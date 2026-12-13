import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { BOOKS } from "../scripts/seed-data";
import { resetDb, signUpUser, TEST_DATABASE_URL } from "./helpers";

let dir = "";
let db: Awaited<ReturnType<typeof resetDb>>;
let ada: { id: string };

function seed(email: string, extra: Record<string, string> = {}, args: string[] = []) {
  return Bun.spawnSync(["bun", "scripts/seed.ts", email, ...args], {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL, COVERS_DIR: dir, ...extra },
    stdout: "pipe",
    stderr: "pipe",
  });
}

beforeAll(async () => {
  db = await resetDb();
  dir = await mkdtemp(join(tmpdir(), "babel-seed-"));
  ada = await signUpUser("seed-ada@example.com");
});

afterAll(() => rm(dir, { recursive: true, force: true }));

const rows = async (userId: string) => {
  const { book, author, bookAuthor } = await import("../src/db/schema");
  return {
    books: await db.select().from(book).where(eq(book.userId, userId)),
    authors: await db.select().from(author).where(eq(author.userId, userId)),
    links: await db.select().from(bookAuthor),
  };
};

test("seeds 32 books with covers on disk at the stored size and ratio", async () => {
  expect(BOOKS).toHaveLength(32);
  const res = seed("seed-ada@example.com");
  expect(res.stderr.toString()).toBe("");
  expect(res.exitCode).toBe(0);
  expect(res.stdout.toString()).toContain("32 books");

  const { books, authors, links } = await rows(ada.id);
  expect(books).toHaveLength(32);
  expect(new Set(authors.map((a) => a.name)).size).toBe(authors.length);
  expect(authors.filter((a) => a.name === "Jorge Luis Borges")).toHaveLength(1);
  expect(links).toHaveLength(BOOKS.reduce((n, b) => n + b.authors.length, 0));

  const files = await readdir(join(dir, ada.id));
  expect(files.sort()).toEqual(books.map((b) => b.coverKey.split("/")[1]).sort());
  for (const b of books) {
    const spec = BOOKS.find((s) => s.title === b.title)!;
    expect(b.status).toBe(spec.status);
    expect(b.format).toBe(spec.format);
    expect(b.createdAt).toEqual(new Date(`${spec.date}T12:00:00Z`));
    expect(b.coverWidth).toBe(600);
    expect(b.coverHeight).toBe(Math.round(600 * spec.ratio));
    const bytes = Buffer.from(await Bun.file(join(dir, b.coverKey)).arrayBuffer());
    const meta = await sharp(bytes).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["webp", b.coverWidth, b.coverHeight]);
    const hash = new Bun.CryptoHasher("sha256").update(bytes).digest("hex").slice(0, 16);
    expect(b.coverKey).toBe(`${ada.id}/${b.id}-${hash}.webp`);
  }
  const spec = BOOKS.find((b) => b.title === "Good Omens")!;
  const goodOmens = books.find((b) => b.title === spec.title)!;
  const names = links.filter((l) => l.bookId === goodOmens.id).sort((a, b) => a.position - b.position);
  expect(names.map((l) => authors.find((a) => a.id === l.authorId)!.name)).toEqual(spec.authors);
});

test("rerunning replaces books and files instead of duplicating", async () => {
  const before = await readdir(join(dir, ada.id));
  const res = seed("seed-ada@example.com");
  expect(res.exitCode).toBe(0);
  const { books, authors } = await rows(ada.id);
  expect(books).toHaveLength(32);
  expect(authors.length).toBe(new Set(BOOKS.flatMap((b) => b.authors)).size);
  const after = await readdir(join(dir, ada.id));
  expect(after).toHaveLength(32);
  expect(after.filter((f) => before.includes(f))).toEqual([]);
});

test("unknown email → non-zero exit, no rows, no files", async () => {
  const res = seed("nobody@example.com");
  expect(res.exitCode).not.toBe(0);
  expect(res.stderr.toString()).toContain("No user with email nobody@example.com");
  expect((await rows(ada.id)).books).toHaveLength(32);
  const { user } = await import("../src/db/schema");
  expect(await db.select().from(user)).toHaveLength(1); // never creates accounts
});

test("refuses NODE_ENV=production without --force", async () => {
  const res = seed("seed-ada@example.com", { NODE_ENV: "production" });
  expect(res.exitCode).not.toBe(0);
  expect(res.stderr.toString()).toContain("--force");
  expect(seed("seed-ada@example.com", { NODE_ENV: "production" }, ["--force"]).exitCode).toBe(0);
});

test("a failed old-cover delete after the swap keeps the new covers and only warns", async () => {
  const { book } = await import("../src/db/schema");
  expect(seed("seed-ada@example.com").exitCode).toBe(0);
  const [first] = (await rows(ada.id)).books;
  // A stored key the storage allow-list rejects makes deleting that old file throw after the commit.
  await db.update(book).set({ coverKey: `${ada.id}/not-allowed.webp` }).where(eq(book.id, first.id));
  const res = seed("seed-ada@example.com");
  expect(res.stderr.toString()).toContain("Could not delete old cover");
  expect(res.exitCode).toBe(0);
  const { books } = await rows(ada.id);
  expect(books).toHaveLength(32);
  for (const b of books) expect(await Bun.file(join(dir, b.coverKey)).exists()).toBe(true);
}, 20_000); // two seed runs
