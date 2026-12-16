import { afterAll, afterEach, beforeAll, expect, mock, spyOn, test } from "bun:test";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { resetDb, signUpUser } from "./helpers";

// No page hosts the form yet (T2), so the action is called directly with the Next request APIs faked:
// the session cookie goes in through headers(), redirect() throws like Next's does.
let cookie = "";
mock.module("next/headers", () => ({ headers: async () => new Headers({ cookie }), cookies: async () => ({}) }));
mock.module("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT:${to}`);
  },
}));

const COVER_ERROR = "We couldn't get that cover. Try another edition.";
const realFetch = globalThis.fetch;
let requested: string[] = [];
let covers: Record<number, Uint8Array> = {};
let root = "";
let db: Awaited<ReturnType<typeof resetDb>>;
let ada: { id: string; cookie: string };
let bob: { id: string; cookie: string };

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "babel-add-book-"));
  process.env.COVERS_DIR = root;
  db = await resetDb();
  ada = await signUpUser("add-ada@example.com");
  bob = await signUpUser("add-bob@example.com");
  const png = await sharp({ create: { width: 300, height: 450, channels: 3, background: "#336699" } }).png().toBuffer();
  covers = { 11: png, 12: new TextEncoder().encode("<html>not an image</html>") };
});
afterEach(async () => {
  globalThis.fetch = realFetch;
  mock.restore();
  const { book, author } = await import("../src/db/schema");
  await db.delete(book);
  await db.delete(author);
  await rm(root, { recursive: true, force: true });
});
afterAll(() => rm(root, { recursive: true, force: true }));

/** Open Library fake: serves `covers` for covers.openlibrary.org, 404 for anything else. */
function fakeOpenLibrary() {
  requested = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    requested.push(String(input));
    const m = /^https:\/\/covers\.openlibrary\.org\/b\/id\/(\d+)-L\.jpg\?default=false$/.exec(String(input));
    const bytes = m && covers[Number(m[1])];
    return bytes ? new Response(bytes as BodyInit) : new Response(null, { status: 404 });
  }) as typeof fetch;
}

function form(fields: Record<string, string | string[]>) {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) for (const item of [v].flat()) data.append(k, item);
  return data;
}
const valid = { coverId: "11", title: "Rayuela", author: ["Julio Cortázar"], status: "reading", format: "physical" };

async function create(fields: Record<string, string | string[]>, as = ada) {
  cookie = as.cookie;
  fakeOpenLibrary();
  const { createBook } = await import("../src/features/books/actions");
  return createBook({}, form(fields)).then(
    (state) => ({ state, redirectedTo: "" }),
    (e: Error) => {
      if (!e.message.startsWith("NEXT_REDIRECT:")) throw e;
      return { state: undefined, redirectedTo: e.message.slice("NEXT_REDIRECT:".length) };
    },
  );
}

const files = () => readdir(root, { recursive: true, withFileTypes: true }).then((l) => l.filter((f) => f.isFile()).map((f) => f.name), () => []);
const rows = async () => db.select().from((await import("../src/db/schema")).book);

test("a valid submission creates one book with ordered authors, reuses an existing author, stores the cover and redirects", async () => {
  const { author, bookAuthor } = await import("../src/db/schema");
  const [existing] = await db.insert(author).values({ userId: ada.id, name: "Julio Cortázar" }).returning();
  const { listBooks } = await import("../src/features/books/queries");
  const out = await create({ ...valid, title: "  Rayuela  ", author: ["Julio Cortázar", " Ana  ", "julio cortázar", "Zed"] });
  expect(out.redirectedTo).toBe("/library");
  expect(requested).toEqual(["https://covers.openlibrary.org/b/id/11-L.jpg?default=false"]);

  const [stored] = await rows();
  expect(stored).toMatchObject({ userId: ada.id, title: "Rayuela", status: "reading", format: "physical", coverWidth: 300, coverHeight: 450 });
  expect(await rows()).toHaveLength(1);
  const [listed] = await listBooks(ada.id);
  expect(listed.authors).toEqual(["Julio Cortázar", "Ana", "Zed"]); // order kept, case-insensitive duplicate dropped
  const links = await db.select().from(bookAuthor);
  expect(links.find((l) => l.position === 0)!.authorId).toBe(existing.id);
  expect((await db.select().from(author)).filter((a) => a.userId === ada.id)).toHaveLength(3); // existing reused, 2 new

  expect(stored.coverKey).toMatch(new RegExp(`^${ada.id}/${stored.id}-[0-9a-f]{16}\\.webp$`));
  const { readFile } = await import("../src/lib/storage");
  const file = (await readFile(stored.coverKey.split("/")))!;
  const meta = await sharp(file).metadata();
  expect([meta.format, meta.width, meta.height]).toEqual(["webp", stored.coverWidth, stored.coverHeight]);
  expect(await files()).toHaveLength(1);
});

test("the session user owns the book whatever the form says, and another user does not see it", async () => {
  const { listBooks } = await import("../src/features/books/queries");
  const out = await create({ ...valid, userId: bob.id, user_id: bob.id, url: "http://127.0.0.1/x", extra: "ignored" });
  expect(out.redirectedTo).toBe("/library");
  expect((await listBooks(ada.id)).map((b) => b.title)).toEqual(["Rayuela"]);
  expect(await listBooks(bob.id)).toEqual([]);
});

test("without a session nothing is fetched or written and the user goes to /sign-in", async () => {
  const out = await create(valid, { id: "", cookie: "" });
  expect(out.redirectedTo).toBe("/sign-in");
  expect(requested).toEqual([]);
  expect(await rows()).toHaveLength(0);
  expect(await files()).toEqual([]);
});

const invalid: [string, Record<string, string | string[]>, string][] = [
  ["empty title", { ...valid, title: "   " }, "title"],
  ["title over 300 chars", { ...valid, title: "x".repeat(301) }, "title"],
  ["no authors", { ...valid, author: [] }, "authors"],
  ["only blank authors", { ...valid, author: ["  ", ""] }, "authors"],
  ["11 authors", { ...valid, author: Array.from({ length: 11 }, (_, i) => `Author ${i}`) }, "authors"],
  ["author over 200 chars", { ...valid, author: ["x".repeat(201)] }, "authors"],
  ["bad status", { ...valid, status: "done" }, "status"],
  ["missing format", { ...valid, format: "" }, "format"],
  ["bad format", { ...valid, format: "audio" }, "format"],
  ["non-numeric coverId", { ...valid, coverId: "abc" }, "coverId"],
  ["coverId that is a URL", { ...valid, coverId: "http://127.0.0.1/x.jpg" }, "coverId"],
  ["zero coverId", { ...valid, coverId: "0" }, "coverId"],
  ["negative coverId", { ...valid, coverId: "-5" }, "coverId"],
  ["fractional coverId", { ...valid, coverId: "1.5" }, "coverId"],
  ["exponent coverId", { ...valid, coverId: "1e3" }, "coverId"],
  ["coverId beyond safe integers", { ...valid, coverId: "9007199254740993" }, "coverId"],
];
test.each(invalid)("invalid input (%s) returns a field error with the submitted values and creates nothing", async (_name, fields, field) => {
  const out = await create(fields);
  expect(out.redirectedTo).toBe("");
  expect(out.state?.errors?.[field as "title"]?.length).toBeGreaterThan(0);
  expect(out.state?.values?.title).toBe(String(fields.title));
  expect(out.state?.values?.authors).toEqual([fields.author].flat());
  expect(requested).toEqual([]);
  expect(await rows()).toHaveLength(0);
  expect(await files()).toEqual([]);
});

test("exactly 10 authors and a 300-char title are accepted", async () => {
  const out = await create({ ...valid, title: "x".repeat(300), author: Array.from({ length: 10 }, (_, i) => `Author ${i}`) });
  expect(out.redirectedTo).toBe("/library");
});

test("a cover id whose bytes are not an image creates nothing and shows the cover error", async () => {
  const out = await create({ ...valid, coverId: "12" });
  expect(out.state?.error).toBe(COVER_ERROR);
  expect(out.state?.values?.title).toBe("Rayuela");
  expect(await rows()).toHaveLength(0);
  expect(await files()).toEqual([]);
});

test("a cover Open Library does not have (404) creates nothing and shows the cover error", async () => {
  const out = await create({ ...valid, coverId: "404" });
  expect(out.state?.error).toBe(COVER_ERROR);
  expect(await rows()).toHaveLength(0);
  expect(await files()).toEqual([]);
});

test("a database failure after the file is written removes the file and writes no rows", async () => {
  const { db: appDb } = await import("../src/db");
  let fileExistedDuringTx = false;
  spyOn(appDb, "transaction").mockImplementation((async () => {
    fileExistedDuringTx = (await files()).length === 1;
    throw new Error("connection lost");
  }) as never);
  spyOn(console, "error").mockImplementation(() => {});
  const out = await create(valid);
  expect(fileExistedDuringTx).toBe(true);
  expect(out.state?.error).toBe("We couldn't save the book. Try again.");
  expect(out.state?.values?.title).toBe("Rayuela");
  mock.restore();
  expect(await files()).toEqual([]);
  expect(await rows()).toHaveLength(0);
});

test("a failure inside the transaction rolls back every row and removes the file", async () => {
  const { bookAuthor } = await import("../src/db/schema");
  const { db: appDb } = await import("../src/db");
  const realTransaction = appDb.transaction.bind(appDb);
  spyOn(appDb, "transaction").mockImplementation(((fn: (tx: never) => Promise<unknown>) =>
    realTransaction(async (tx) => {
      const inner = new Proxy(tx, {
        get: (t, p, r) => (p === "insert" ? (table: unknown) => (table === bookAuthor ? { values: () => Promise.reject(new Error("boom")) } : t.insert(table as never)) : Reflect.get(t, p, r)),
      });
      return fn(inner as never);
    })) as never);
  spyOn(console, "error").mockImplementation(() => {});
  const { author } = await import("../src/db/schema");
  const out = await create(valid);
  mock.restore();
  expect(out.state?.error).toBe("We couldn't save the book. Try again.");
  expect(await rows()).toHaveLength(0);
  expect(await db.select().from(author)).toHaveLength(0);
  expect(await files()).toEqual([]);
});
