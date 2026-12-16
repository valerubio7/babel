import { afterAll, afterEach, beforeAll, expect, mock, spyOn, test } from "bun:test";
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { resetDb, signUpUser } from "./helpers";

// Same harness as tests/add-book.test.ts: no page hosts these actions yet (T2b), so they are called directly
// with the Next request APIs faked (session cookie via headers(), redirect() throws like Next's).
let cookie = "";
mock.module("next/headers", () => ({ headers: async () => new Headers({ cookie }), cookies: async () => ({}) }));
mock.module("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT:${to}`);
  },
}));

const SAVE_LIMITED = "You're adding books too fast. Try again in a minute.";
const NOT_FOUND = "Book not found.";
const realFetch = globalThis.fetch;
let requested: string[] = [];
let root = "";
let png: Buffer;
let png2: Buffer;
let db: Awaited<ReturnType<typeof resetDb>>;
let ada: { id: string; cookie: string };
let bob: { id: string; cookie: string };
let covers: Record<number, Uint8Array> = {};

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "babel-detail-"));
  process.env.COVERS_DIR = root;
  db = await resetDb();
  ada = await signUpUser("detail-ada@example.com");
  bob = await signUpUser("detail-bob@example.com");
  png = await sharp({ create: { width: 300, height: 450, channels: 3, background: "#336699" } }).png().toBuffer();
  png2 = await sharp({ create: { width: 200, height: 320, channels: 3, background: "#993333" } }).png().toBuffer();
  covers = { 11: png, 21: png2 };
});
afterEach(async () => {
  globalThis.fetch = realFetch;
  mock.restore();
  const { book, author, rateLimit } = await import("../src/db/schema");
  await db.delete(book);
  await db.delete(author);
  await db.delete(rateLimit);
  await rm(root, { recursive: true, force: true });
});
afterAll(() => rm(root, { recursive: true, force: true }));

function fakeOpenLibrary() {
  requested = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    requested.push(String(input));
    const m = /^https:\/\/covers\.openlibrary\.org\/b\/id\/(\d+)-L\.jpg\?default=false$/.exec(String(input));
    const bytes = m && covers[Number(m[1])];
    return bytes ? new Response(bytes as BodyInit) : new Response(null, { status: 404 });
  }) as typeof fetch;
}

type Fields = Record<string, string | string[] | File>;
function form(fields: Fields) {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) for (const item of v instanceof File ? [v] : [v].flat()) data.append(k, item);
  return data;
}
/** Runs an action; a redirect comes back as `redirectedTo` (like add-book.test.ts). */
async function run<T>(fn: () => Promise<T>) {
  return fn().then(
    (state) => ({ state, redirectedTo: "" }),
    (e: Error) => {
      if (!e.message.startsWith("NEXT_REDIRECT:")) throw e;
      return { state: undefined, redirectedTo: e.message.slice("NEXT_REDIRECT:".length) };
    },
  );
}
const actions = () => import("../src/features/books/actions");

const valid = { coverId: "11", title: "Rayuela", author: ["Julio Cortázar", "Ana"], status: "reading", format: "physical" };
/** Creates a book with createBook (real pipeline), then clears the save counter so limits start fresh. */
async function seed(as = ada, fields: Fields = valid) {
  cookie = as.cookie;
  fakeOpenLibrary();
  const { createBook } = await actions();
  await run(() => createBook({}, form(fields)));
  const { book, rateLimit } = await import("../src/db/schema");
  await db.delete(rateLimit);
  const all = await db.select().from(book);
  return all.filter((b) => b.userId === as.id).at(-1)!;
}
async function update(id: string, fields: Fields, as = ada) {
  cookie = as.cookie;
  fakeOpenLibrary();
  const { updateBook } = await actions();
  return run(() => updateBook({}, form({ bookId: id, ...fields })));
}
async function setStatus(id: string, status: string, as = ada) {
  cookie = as.cookie;
  const { updateStatus } = await actions();
  return run(() => updateStatus({}, form({ bookId: id, status })));
}
async function remove(id: string, as = ada) {
  cookie = as.cookie;
  const { deleteBook } = await actions();
  return run(() => deleteBook({}, form({ bookId: id })));
}

const files = () => readdir(root, { recursive: true, withFileTypes: true }).then((l) => l.filter((f) => f.isFile()).map((f) => `${f.parentPath.split("/").at(-1)}/${f.name}`), () => []);
const rowOf = async (id: string) => {
  const { book } = await import("../src/db/schema");
  const { eq } = await import("drizzle-orm");
  return (await db.select().from(book).where(eq(book.id, id)))[0];
};
const links = async () => (await import("../src/db/schema")).bookAuthor && db.select().from((await import("../src/db/schema")).bookAuthor);
const edit = { title: "Hopscotch", author: ["Zed", "Julio Cortázar"], status: "finished", format: "digital" };

// --- getBook ---

test("getBook returns the user's book with ordered authors, cover url and dimensions", async () => {
  const b = await seed();
  const { getBook } = await import("../src/features/books/queries");
  const got = await getBook(ada.id, b.id);
  expect(got).toMatchObject({ id: b.id, title: "Rayuela", authors: ["Julio Cortázar", "Ana"], status: "reading", format: "physical", coverUrl: `/covers/${b.coverKey}`, coverWidth: 300, coverHeight: 450 });
  expect(got!.createdAt).toEqual(b.createdAt);
});

test("getBook is null for another user's book and for a malformed id", async () => {
  const b = await seed();
  const { getBook } = await import("../src/features/books/queries");
  expect(await getBook(bob.id, b.id)).toBeNull();
  expect(await getBook(ada.id, "not-a-uuid")).toBeNull();
  expect(await getBook(ada.id, "00000000-0000-4000-8000-000000000000")).toBeNull();
});

// --- updateStatus ---

test("updateStatus changes the user's book and returns a message", async () => {
  const b = await seed();
  const out = await setStatus(b.id, "finished");
  expect(out.redirectedTo).toBe("");
  expect(out.state).toEqual({ message: "Saved: Finished" });
  expect((await rowOf(b.id)).status).toBe("finished");
});

test("updateStatus on another user's book is not found and writes nothing", async () => {
  const b = await seed();
  const out = await setStatus(b.id, "finished", bob);
  expect(out.state).toEqual({ error: NOT_FOUND, notFound: true });
  expect((await rowOf(b.id)).status).toBe("reading");
  expect((await setStatus("nope", "finished")).state).toEqual({ error: NOT_FOUND, notFound: true });
});

test("updateStatus rejects an unknown status and writes nothing", async () => {
  const b = await seed();
  const out = await setStatus(b.id, "done");
  expect(out.state).toEqual({ error: "Choose a status." });
  expect((await rowOf(b.id)).status).toBe("reading");
});

// --- updateBook ---

test("updateBook changes title, authors (order, reuse, dedupe), status and format, keeps the cover, and redirects to the book", async () => {
  const { author } = await import("../src/db/schema");
  const b = await seed();
  const before = await files();
  const [julio] = await db.select().from(author).where((await import("drizzle-orm")).eq(author.name, "Julio Cortázar"));
  const out = await update(b.id, { ...edit, title: "  Hopscotch ", author: ["Zed", " ", "Julio Cortázar", "zed"] });
  expect(out.redirectedTo).toBe(`/library/${b.id}`);
  expect(await rowOf(b.id)).toMatchObject({ title: "Hopscotch", status: "finished", format: "digital", coverKey: b.coverKey, coverWidth: 300, coverHeight: 450 });
  const { getBook } = await import("../src/features/books/queries");
  expect((await getBook(ada.id, b.id))!.authors).toEqual(["Zed", "Julio Cortázar"]);
  expect((await links()).find((l) => l.position === 1)!.authorId).toBe(julio.id); // existing author reused
  expect(await links()).toHaveLength(2);
  expect(requested).toEqual([]); // no cover change: nothing downloaded
  expect(await files()).toEqual(before); // same file kept
});

const invalid: [string, Fields, string][] = [
  ["empty title", { ...edit, title: " " }, "title"],
  ["no authors", { ...edit, author: [] }, "authors"],
  ["11 authors", { ...edit, author: Array.from({ length: 11 }, (_, i) => `A${i}`) }, "authors"],
  ["bad status", { ...edit, status: "done" }, "status"],
  ["bad format", { ...edit, format: "audio" }, "format"],
  ["bad coverId", { ...edit, coverId: "abc" }, "coverId"],
];
test.each(invalid)("updateBook with invalid input (%s) keeps the submitted values and writes nothing", async (_n, fields, field) => {
  const b = await seed();
  const before = await files();
  const out = await update(b.id, fields);
  expect(out.redirectedTo).toBe("");
  expect((out.state as { errors: Record<string, string[]> }).errors[field].length).toBeGreaterThan(0);
  expect((out.state as { values: { title: string; authors: string[] } }).values).toMatchObject({ title: String(fields.title), authors: [fields.author].flat() });
  expect(await rowOf(b.id)).toMatchObject({ title: "Rayuela", status: "reading", format: "physical", coverKey: b.coverKey });
  expect((await links()).length).toBe(2);
  expect(requested).toEqual([]);
  expect(await files()).toEqual(before);
});

test("updateBook with an uploaded cover stores the new file, deletes the old one and points the row to it", async () => {
  const b = await seed();
  const out = await update(b.id, { ...edit, cover: new File([png2 as BlobPart], "c.png", { type: "image/png" }) });
  expect(out.redirectedTo).toBe(`/library/${b.id}`);
  const row = await rowOf(b.id);
  expect(row.coverKey).not.toBe(b.coverKey);
  expect(row).toMatchObject({ coverWidth: 200, coverHeight: 320 });
  expect(await files()).toEqual([row.coverKey]);
  expect(requested).toEqual([]);
});

test("updateBook with another Open Library edition does the same and an uploaded file wins over coverId", async () => {
  const b = await seed();
  const out = await update(b.id, { ...edit, coverId: "21" });
  expect(out.redirectedTo).toBe(`/library/${b.id}`);
  expect(requested).toEqual(["https://covers.openlibrary.org/b/id/21-L.jpg?default=false"]);
  const row = await rowOf(b.id);
  expect(row).toMatchObject({ coverWidth: 200, coverHeight: 320 });
  expect(await files()).toEqual([row.coverKey]);

  const up = await update(b.id, { ...edit, coverId: "21", cover: new File([png as BlobPart], "c.png") });
  expect(up.redirectedTo).toBe(`/library/${b.id}`);
  expect(requested).toEqual([]);
  expect(await rowOf(b.id)).toMatchObject({ coverWidth: 300, coverHeight: 450 });
  expect(await files()).toHaveLength(1);
});

test("updateBook with a cover that cannot be downloaded or decoded keeps the book and its file", async () => {
  const b = await seed();
  spyOn(console, "error").mockImplementation(() => {});
  const missing = await update(b.id, { ...edit, coverId: "404" });
  expect((missing.state as { error: string }).error).toBe("We couldn't get that cover. Try another edition.");
  const bad = await update(b.id, { ...edit, cover: new File(["<html>"], "c.png") });
  expect((bad.state as { errors: { cover: string[] } }).errors.cover[0]).toContain("isn't a supported image");
  expect(await rowOf(b.id)).toMatchObject({ title: "Rayuela", coverKey: b.coverKey });
  expect(await files()).toEqual([b.coverKey]);
});

test("a database failure during updateBook removes the new file and leaves the old file and the row intact", async () => {
  const b = await seed();
  const { db: appDb } = await import("../src/db");
  spyOn(appDb, "transaction").mockImplementation((async () => {
    throw new Error("connection lost");
  }) as never);
  const logged = spyOn(console, "error").mockImplementation(() => {});
  const out = await update(b.id, { ...edit, coverId: "21" });
  const lines = logged.mock.calls.map((c) => c.join(" "));
  mock.restore();
  expect((out.state as { error: string; values: { title: string } }).error).toBe("We couldn't save the book. Try again.");
  expect((out.state as { values: { title: string } }).values.title).toBe("Hopscotch");
  expect(lines).toEqual(["Saving the book failed: Error"]);
  expect(await rowOf(b.id)).toMatchObject({ title: "Rayuela", coverKey: b.coverKey });
  expect(await files()).toEqual([b.coverKey]);
});

test("a cover whose bytes equal the current one keeps the file (same key is never deleted)", async () => {
  const b = await seed();
  const out = await update(b.id, { ...edit, coverId: "11" });
  expect(out.redirectedTo).toBe(`/library/${b.id}`);
  expect((await rowOf(b.id)).coverKey).toBe(b.coverKey);
  expect(await files()).toEqual([b.coverKey]);
});

test("updateBook on another user's book is not found and changes nothing", async () => {
  const b = await seed();
  const out = await update(b.id, { ...edit, coverId: "21" }, bob);
  expect(out.state).toMatchObject({ error: NOT_FOUND, notFound: true });
  expect(requested).toEqual([]);
  expect(await rowOf(b.id)).toMatchObject({ title: "Rayuela", status: "reading", coverKey: b.coverKey });
  expect(await files()).toEqual([b.coverKey]);
  expect((await update("nope", edit)).state).toMatchObject({ notFound: true });
});

test("the save limit counts cover changes only: 10 pass, the 11th is refused untouched; edits without a cover are never limited", async () => {
  const b = await seed();
  for (let i = 0; i < 12; i++) expect((await update(b.id, { ...edit, title: `T${i}` })).redirectedTo).toBe(`/library/${b.id}`);
  for (let i = 0; i < 10; i++) expect((await update(b.id, { ...edit, coverId: i % 2 ? "11" : "21" })).redirectedTo).toBe(`/library/${b.id}`);
  const before = await rowOf(b.id);
  const out = await update(b.id, { ...edit, title: "Limited", coverId: "11" });
  expect(out.state).toMatchObject({ error: SAVE_LIMITED });
  expect(requested).toEqual([]);
  expect(await rowOf(b.id)).toEqual(before);
  expect((await update(b.id, { ...edit, title: "Still fine" })).redirectedTo).toBe(`/library/${b.id}`);
});

test("updateBook without a session goes to /sign-in and writes nothing", async () => {
  const b = await seed();
  const out = await update(b.id, edit, { id: "", cookie: "" });
  expect(out.redirectedTo).toBe("/sign-in");
  expect((await rowOf(b.id)).title).toBe("Rayuela");
});

// --- deleteBook ---

test("deleteBook removes the user's book, its book_author rows and its cover file, then redirects to /library", async () => {
  const b = await seed();
  const other = await seed(ada, { ...valid, title: "Other" });
  expect(await files()).toHaveLength(2);
  const out = await remove(b.id);
  expect(out.redirectedTo).toBe("/library");
  expect(await rowOf(b.id)).toBeUndefined();
  expect((await links()).length).toBe(2); // the other book keeps its own
  expect(await files()).toEqual([other.coverKey]);
});

test("deleteBook on another user's book or a malformed id is not found and deletes nothing", async () => {
  const b = await seed();
  const out = await remove(b.id, bob);
  expect(out.state).toEqual({ error: NOT_FOUND, notFound: true });
  expect((await remove("nope")).state).toEqual({ error: NOT_FOUND, notFound: true });
  expect(await rowOf(b.id)).toBeDefined();
  expect(await files()).toEqual([b.coverKey]);
  expect((await links()).length).toBe(2);
});

test("when the cover file cannot be deleted after the commit the row is gone and one safe line is logged", async () => {
  const b = await seed();
  const [dir, name] = b.coverKey.split("/");
  await rm(join(root, dir, name));
  await mkdir(join(root, dir, name)); // not a regular file: storage refuses to unlink it
  const logged = spyOn(console, "error").mockImplementation(() => {});
  const out = await remove(b.id);
  expect(out.redirectedTo).toBe("/library");
  expect(await rowOf(b.id)).toBeUndefined();
  expect(logged.mock.calls.map((c) => c.join(" "))).toEqual(["Deleting the cover failed: Error"]);
});
