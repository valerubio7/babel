import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { resetDb, signUpUser, startApp, stopApp } from "./helpers";

// Needs a production build first: `bun run build`. Open Library is answered by tests/fake-openlibrary.ts (preloaded into the server only).
// Everything goes through the running app over HTTP, the way a browser without JavaScript would use it: the rendered forms' hidden fields are posted back.
const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
let server: ReturnType<typeof Bun.spawn>;
let dir = "";
let ada: { cookie: string; id: string };
let bob: { cookie: string; id: string };

const page = async (path: string, cookie = ada.cookie) => {
  const res = await fetch(BASE + path, { redirect: "manual", headers: { cookie } });
  return { res, html: (await res.text()).replaceAll("<!-- -->", "") }; // React splits text around interpolations
};
const decode = (s: string) => s.replaceAll("&quot;", '"').replaceAll("&amp;", "&");
/** Posts the form labelled `label` of the page at `path`: its hidden inputs (the `$ACTION_*` ones and the book id) plus `fields` and `files`. */
const submit = async (path: string, label: string, fields: [string, string][], files: [string, Blob][] = [], cookie = ada.cookie) => {
  const { html } = await page(path, cookie);
  const start = html.lastIndexOf("<form", html.indexOf(`aria-label="${label}"`));
  expect(start).toBeGreaterThanOrEqual(0);
  const form = html.slice(start, html.indexOf("</form>", start));
  const body = new FormData();
  for (const m of form.matchAll(/<input type="hidden" name="([^"]*)"(?: value="([^"]*)")?/g)) {
    if (m[1].startsWith("$ACTION") || !fields.some(([k]) => k === m[1])) body.append(m[1], decode(m[2] ?? "")); // a posted field replaces the hidden one of the same name
  }
  for (const [k, v] of fields) body.append(k, v);
  for (const [k, v] of files) body.append(k, v, "cover.png");
  const res = await fetch(BASE + path, { method: "POST", redirect: "manual", headers: { cookie, origin: BASE }, body });
  return { res, html: (await res.text()).replaceAll("<!-- -->", "") };
};
const addBook = async (cookie: string, title: string, authors: string[], status: string, format: string) => {
  const fields: [string, string][] = [["coverId", "1001"], ["title", title], ...authors.map((a): [string, string] => ["author", a]), ["status", status], ["format", format]];
  const { res } = await submit("/library/new?q=Rayuela&pick=1001", "Edit and save", fields, [], cookie);
  expect(res.status).toBeLessThan(400);
  const { html } = await page("/library", cookie);
  const tag = [...html.matchAll(/<a [^>]*>/g)].map((m) => m[0]).find((t) => t.includes(`aria-label="${title},`))!;
  return /href="\/library\/([0-9a-f-]{36})"/.exec(tag)![1];
};
const files = async (userId: string) => (await readdir(join(dir, userId)).catch(() => [])).sort();
const pressed = (html: string) =>
  [...html.matchAll(/<button[^>]*>/g)].map((m) => m[0]).filter((t) => t.includes('name="status"') && t.includes('aria-pressed="true"')).map((t) => /value="(\w+)"/.exec(t)![1]);
const png = (color: string) => sharp({ create: { width: 200, height: 300, channels: 3, background: color } }).png().toBuffer();

let rayuela = "";
let owned = "";

beforeAll(async () => {
  await resetDb();
  dir = await mkdtemp(join(tmpdir(), "babel-detail-page-"));
  ada = await signUpUser("detail-page-ada@example.com");
  bob = await signUpUser("detail-page-bob@example.com");
  server = await startApp(PORT, { COVERS_DIR: dir }, "./tests/fake-openlibrary.ts");
  rayuela = await addBook(ada.cookie, "Rayuela", ["Julio Cortázar", "Gregory Rabassa"], "reading", "physical");
  owned = await addBook(bob.cookie, "Pedro Páramo", ["Juan Rulfo"], "pending", "digital");
}, 120_000);

afterAll(async () => {
  await stopApp(server);
  await rm(dir, { recursive: true, force: true });
});

test("direct load of an own book: the library with the book window open over it: cover, title, authors, status, format and registered date", async () => {
  const { res, html } = await page(`/library/${rayuela}`);
  expect(res.status).toBe(200);
  expect(html).toContain("Rayuela");
  expect(html).toContain("Julio Cortázar &amp; Gregory Rabassa");
  expect(html).toContain("Ex libris");
  expectLibraryWithWindow(html, "Book detail");
  expect(pressed(html)).toEqual(["reading"]);
  expect(html).toMatch(/Format[\s\S]*Physical/);
  expect(html).toMatch(/Registered[\s\S]*<time datetime="\d{4}-\d{2}-\d{2}">[A-Z][a-z]{2} \d{1,2}, \d{4}<\/time>/i);
  expect(html).toMatch(new RegExp(`<img[^>]*src="/covers/${ada.id}/${rayuela}-[0-9a-f]{16}\\.webp"`));
  expect(html).toContain("Edit");
  expect(html).not.toContain("Delete book"); // Delete lives only inside Edit
  expect(html).not.toContain("?delete=1");
});

/** S6: no full pages. A direct load is the library (grid, filters) with the floating window over it, and none of the old page's markers. */
const expectLibraryWithWindow = (html: string, label: string) => {
  expect(html).toContain("All books"); // the library behind
  expect(html).toContain('id="library-root"');
  expect(html).toContain('aria-label="Rayuela,');
  expect(html).toContain('role="dialog"');
  expect(html).toContain(`>${label}</p>`);
  expect(html).not.toContain("data-book-page");
  expect(html).not.toContain("← Your library");
  // One library per document: pages of /library, /library/<id> and /library/new render none of their own, or a hidden copy of the previous page would keep a second one.
  expect(html.match(/id="library-root"/g)).toHaveLength(1);
  expect(html.match(/id="status-all"/g)).toHaveLength(1);
};

test("direct load of ?edit=1, ?delete=1 and the edition search also open the window over the library", async () => {
  const edit = (await page(`/library/${rayuela}?edit=1`)).html;
  expectLibraryWithWindow(edit, "Book detail");
  expect(edit).toContain("Save changes");
  const del = (await page(`/library/${rayuela}?delete=1`)).html;
  expectLibraryWithWindow(del, "Book detail");
  expect(del).toContain('role="alertdialog"');
  const search = (await page(`/library/${rayuela}?edit=1&q=Rayuela`)).html;
  expectLibraryWithWindow(search, "Book detail");
  expect(search).toContain("2 editions for “Rayuela”");
  const picked = (await page(`/library/${rayuela}?edit=1&coverId=1002`)).html;
  expectLibraryWithWindow(picked, "Book detail");
  expect(picked).toContain("https://covers.openlibrary.org/b/id/1002-M.jpg");
});

test("the edit view offers Delete book, linking to the confirmation", async () => {
  const { html } = await page(`/library/${rayuela}?edit=1`);
  expect(html).toContain("Delete book");
  expect(html).toContain(`href="/library/${rayuela}?delete=1"`);
});

// With cacheComponents the shell is streamed before the page runs, so notFound() answers 200 with the not-found UI and a noindex tag (Next docs, "Status codes").
// What matters here: another user's book looks exactly like a missing one, and nothing of the book is rendered.
const isNotFound = (html: string) => html.includes("This page could not be found.") && html.includes('content="noindex"');
test("another user's book, an unknown id and a malformed id all render the same not-found page; signed out goes to /sign-in", async () => {
  const foreign = await page(`/library/${owned}`); // Bob's book, Ada's session
  expect(isNotFound(foreign.html)).toBe(true);
  expect(foreign.html).not.toContain("Pedro Páramo");
  expect(foreign.html).not.toContain(bob.id);
  expect(isNotFound((await page(`/library/${crypto.randomUUID()}`)).html)).toBe(true);
  expect(isNotFound((await page("/library/not-a-uuid")).html)).toBe(true);
  const out = await fetch(`${BASE}/library/${rayuela}`, { redirect: "manual" });
  expect(out.status).toBeGreaterThanOrEqual(300);
  expect(out.status).toBeLessThan(400);
  expect(new URL(out.headers.get("location")!, BASE).pathname).toBe("/sign-in");
});

test("status form without JS: posting a status changes the book and the page shows it", async () => {
  const { res, html } = await submit(`/library/${rayuela}`, "Reading status", [["status", "finished"]]);
  expect(res.status).toBe(200);
  expect(html).toContain("Saved: Finished");
  expect(pressed((await page(`/library/${rayuela}`)).html)).toEqual(["finished"]);
  expect((await page("/library")).html).toContain(`aria-label="Rayuela, by Julio Cortázar & Gregory Rabassa. Finished`.replace("&", "&amp;"));
  const bad = await submit(`/library/${rayuela}`, "Reading status", [["status", "burning"]]);
  expect(bad.html).toContain("Choose a status.");
  expect(pressed((await page(`/library/${rayuela}`)).html)).toEqual(["finished"]);
});

test("Edit is a link to ?edit=1 and the edit form comes prefilled", async () => {
  expect((await page(`/library/${rayuela}`)).html).toMatch(new RegExp(`<a[^>]*href="/library/${rayuela}\\?edit=1"[^>]*>[\\s\\S]*?Edit`));
  const { res, html } = await page(`/library/${rayuela}?edit=1`);
  expect(res.status).toBe(200);
  expect(html).toContain("Edit book");
  expect(html).toContain('value="Rayuela"');
  expect([...html.matchAll(/name="author"[^>]*value="([^"]*)"/g)].map((m) => m[1])).toEqual(["Julio Cortázar", "Gregory Rabassa", ""]);
  expect(html).toMatch(/value="finished"[^>]*checked|checked[^>]*value="finished"/);
  expect(html).toMatch(/value="physical"[^>]*checked|checked[^>]*value="physical"/);
  expect(html).toContain("Upload another image");
  expect(html).toContain("Choose another edition");
  expect(html).toContain("Save changes");
});

test("edit post: new title and authors are saved and it redirects to the detail", async () => {
  const { res } = await submit(`/library/${rayuela}?edit=1`, "Edit book", [["title", "Hopscotch"], ["author", "Julio Cortázar"], ["author", ""], ["status", "reading"], ["format", "digital"]]);
  expect(res.status).toBe(303);
  expect(new URL(res.headers.get("location")!, BASE).pathname).toBe(`/library/${rayuela}`);
  const { html } = await page(`/library/${rayuela}`);
  expect(html).toContain("Hopscotch");
  expect(html).not.toContain("Gregory Rabassa");
  expect(pressed(html)).toEqual(["reading"]);
  expect(html).toMatch(/Format[\s\S]*Digital/);
});

test("invalid edit post keeps the values and shows the field error", async () => {
  const { res, html } = await submit(`/library/${rayuela}?edit=1`, "Edit book", [["title", ""], ["author", "Someone Else"], ["status", "finished"], ["format", "physical"]]);
  expect(res.status).toBe(200);
  expect(html).toContain("Enter a title.");
  expect(html).toContain('value="Someone Else"');
  expect(html).toMatch(/value="finished"[^>]*checked|checked[^>]*value="finished"/);
  const { html: after } = await page(`/library/${rayuela}`);
  expect(after).toContain("Hopscotch"); // nothing was written
});

test("edit with an uploaded file replaces the cover: the old file is gone, the new one is served", async () => {
  const before = await files(ada.id);
  const oldSrc = /src="(\/covers\/[^"]+)"/.exec((await page(`/library/${rayuela}`)).html)![1];
  const fields: [string, string][] = [["title", "Hopscotch"], ["author", "Julio Cortázar"], ["status", "reading"], ["format", "digital"]];
  const { res } = await submit(`/library/${rayuela}?edit=1`, "Edit book", fields, [["cover", new Blob([await png("#993333")], { type: "image/png" })]]);
  expect(res.status).toBe(303);
  const after = await files(ada.id);
  expect(after.length).toBe(before.length);
  const newSrc = /src="(\/covers\/[^"]+)"/.exec((await page(`/library/${rayuela}`)).html)![1];
  expect(newSrc).not.toBe(oldSrc);
  expect(after).not.toContain(oldSrc.split("/").pop()!);
  expect((await fetch(BASE + newSrc, { headers: { cookie: ada.cookie } })).status).toBe(200);
  expect((await fetch(BASE + oldSrc, { headers: { cookie: ada.cookie } })).status).toBe(404);
});

test("Choose another edition: a search inside the page, results link back with the picked cover, posting uses it", async () => {
  const { res, html } = await page(`/library/${rayuela}?edit=1&q=Rayuela`);
  expect(res.status).toBe(200);
  expect(html).toContain("Choose another edition");
  expect(html).toContain("2 editions for “Rayuela”");
  expect(html).toContain(`href="/library/${rayuela}?edit=1&amp;coverId=1002"`);
  expect(html).toContain("← Back to editing");
  const picked = await page(`/library/${rayuela}?edit=1&coverId=1002`);
  expect(picked.html).toContain("https://covers.openlibrary.org/b/id/1002-M.jpg");
  expect(picked.html).toContain('name="coverId"');
  const oldSrc = /src="(\/covers\/[^"]+)"/.exec((await page(`/library/${rayuela}`)).html)![1];
  const { res: saved } = await submit(`/library/${rayuela}?edit=1&coverId=1002`, "Edit book", [["title", "Hopscotch"], ["author", "Julio Cortázar"], ["status", "reading"], ["format", "digital"]]);
  expect(saved.status).toBe(303);
  expect((await fetch(BASE + oldSrc, { headers: { cookie: ada.cookie } })).status).toBe(404);
  expect((await page(`/library/${rayuela}`)).html).not.toContain(oldSrc);
});

test("another user cannot reach the edit or delete views of a book, nor post to it", async () => {
  expect(isNotFound((await page(`/library/${owned}?edit=1`)).html)).toBe(true);
  expect(isNotFound((await page(`/library/${owned}?delete=1`)).html)).toBe(true);
  const edit = await submit(`/library/${rayuela}?edit=1`, "Edit book", [["bookId", owned], ["title", "Hijacked"], ["author", "X"], ["status", "pending"], ["format", "physical"]]);
  expect(edit.html).toContain("Book not found.");
  const del = await submit(`/library/${rayuela}?delete=1`, "Delete book", [["bookId", owned]]);
  expect(del.res.status).toBe(200);
  expect((await page(`/library/${owned}`, bob.cookie)).html).toContain("Pedro Páramo");
});

test("?delete=1 renders the confirmation; posting it deletes the book and its file and goes to /library", async () => {
  const id = await addBook(ada.cookie, "Temporary", ["Nobody"], "pending", "physical");
  const { html } = await page(`/library/${id}?delete=1`);
  expect(html).toContain('role="alertdialog"');
  expect(html).toContain("Delete Temporary?");
  expect(html).toContain("This removes the book and its cover.");
  expect(html).toMatch(new RegExp(`<a[^>]*href="/library/${id}"[^>]*>[\\s\\S]*?Cancel`));
  const before = await files(ada.id);
  const { res } = await submit(`/library/${id}?delete=1`, "Delete book", []);
  expect(res.status).toBe(303);
  expect(new URL(res.headers.get("location")!, BASE).pathname).toBe("/library");
  expect((await files(ada.id)).length).toBe(before.length - 1);
  expect(isNotFound((await page(`/library/${id}`)).html)).toBe(true);
  expect((await page("/library")).html).not.toContain('aria-label="Temporary,');
});

test("the modal slot does not break /library and /library/new", async () => {
  const lib = await page("/library");
  expect(lib.res.status).toBe(200);
  expect(lib.html).toContain("All books");
  expect(lib.html).not.toContain('role="dialog"');
  expect(lib.html).toContain(`href="/library/${rayuela}"`);
  const add = await page("/library/new");
  expect(add.res.status).toBe(200);
  expect(add.html).toContain("Add a book");
  expect(add.html).toContain('role="dialog"'); // the window, over the library
  expect(add.html).toContain("All books");
  expect(add.html.match(/id="library-root"/g)).toHaveLength(1);
  expect(lib.html.match(/id="library-root"/g)).toHaveLength(1);
  expect((await page("/library/new?q=Rayuela")).html).toContain('href="/library/new?q=Rayuela&amp;pick=1002"');
});

test("the author suggestions a form receives are only the signed-in user's own authors", async () => {
  const diana = await addBook(ada.cookie, "Árbol de Diana", ["Alejandra Pizarnik"], "pending", "physical");
  for (const path of ["/library/new?manual=1", `/library/${diana}?edit=1`]) {
    const mine = (await page(path)).html;
    expect(mine).toContain("Alejandra Pizarnik");
    expect(mine).not.toContain("Juan Rulfo"); // Bob's author
  }
  const theirs = (await page("/library/new?manual=1", bob.cookie)).html;
  expect(theirs).toContain("Juan Rulfo");
  expect(theirs).not.toContain("Pizarnik");
});
