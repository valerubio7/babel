import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDb, signUpUser, startApp, stopApp } from "./helpers";

// Needs a production build first: `bun run build`. Open Library is answered by tests/fake-openlibrary.ts,
// preloaded into the server process only: production code has no seam, and the real network is never touched.
const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
let server: ReturnType<typeof Bun.spawn>;
let dir = "";
let cookie = "";

const page = async (path: string) => {
  const res = await fetch(BASE + path, { redirect: "manual", headers: { cookie } });
  return { res, html: (await res.text()).replaceAll("<!-- -->", "") }; // React splits text around interpolations
};
/** Post the rendered form the way a browser without JS does: its hidden `$ACTION_*` inputs plus the fields. */
const post = async (path: string, fields: [string, string][]) => {
  const { html } = await page(path);
  const start = html.lastIndexOf("<form", html.indexOf('id="edit-title"'));
  const form = html.slice(start, html.indexOf("</form>", start)); // only this form: the library's sign-out form comes after the window
  const body = new FormData();
  for (const m of form.matchAll(/<input type="hidden" name="(\$ACTION[^"]*)"(?: value="([^"]*)")?/g)) body.append(m[1], (m[2] ?? "").replaceAll("&quot;", '"'));
  for (const [k, v] of fields) body.append(k, v);
  const res = await fetch(BASE + path, { method: "POST", redirect: "manual", headers: { cookie, origin: BASE }, body });
  return { res, html: await res.text() };
};
const GOOD: [string, string][] = [
  ["coverId", "1001"],
  ["title", "Rayuela"],
  ["author", "Julio Cortázar"],
  ["author", ""],
  ["status", "reading"],
  ["format", "physical"],
];

beforeAll(async () => {
  await resetDb();
  dir = await mkdtemp(join(tmpdir(), "babel-add-page-"));
  ({ cookie } = await signUpUser("page-ada@example.com"));
  server = await startApp(PORT, { COVERS_DIR: dir }, "./tests/fake-openlibrary.ts");
}, 120_000);

afterAll(async () => {
  await stopApp(server);
  await rm(dir, { recursive: true, force: true });
});

test("signed out → redirected to /sign-in", async () => {
  const res = await fetch(`${BASE}/library/new`, { redirect: "manual" });
  expect(res.status).toBeGreaterThanOrEqual(300);
  expect(res.status).toBeLessThan(400);
  expect(new URL(res.headers.get("location")!, BASE).pathname).toBe("/sign-in");
});

test("no query: the library with the Add book window: title and the search form", async () => {
  const { res, html } = await page("/library/new");
  expect(res.status).toBe(200);
  expect(html).toContain("Add a book");
  expect(html).not.toContain("← Your library");
  expect(html).not.toContain("data-book-page");
  expect(html).toContain('role="dialog"');
  expect(html).toContain(">Add book</p>");
  expect(html).toContain('id="library-root"');
  expect(html).toContain("All books"); // the library behind the window
  expect(html).toContain("Search by title or ISBN");
  expect(html).toMatch(/<form[^>]*action="\/library\/new"/);
  expect(html).toContain('name="q"');
  expect(html).not.toContain("Edit and save");
});

test("results: cards are links to ?q&pick with accessible names; the query stays in the field", async () => {
  const { html } = await page("/library/new?q=Rayuela");
  expect(html).toContain('aria-label="Rayuela, by Julio Cortázar"');
  expect(html).toContain('aria-label="Hopscotch, by Julio Cortázar, Gregory Rabassa"');
  expect(html).toContain('href="/library/new?q=Rayuela&amp;pick=1002"');
  expect(html).toContain("https://covers.openlibrary.org/b/id/1001-M.jpg");
  expect(html).toContain('value="Rayuela"');
  expect(html).not.toContain("Edit and save");
});

test("picked edition: form prefilled in order with one extra author row; Pending is the default", async () => {
  const { html } = await page("/library/new?q=Rayuela&pick=1002");
  expect(html).toContain("Edit and save");
  expect(html).toContain('name="coverId"');
  expect(html).toContain('value="1002"');
  expect(html).toContain('value="Hopscotch"');
  const authors = [...html.matchAll(/name="author"[^>]*value="([^"]*)"/g)].map((m) => m[1]);
  expect(authors).toEqual(["Julio Cortázar", "Gregory Rabassa", ""]);
  expect(html).toMatch(/value="pending"[^>]*checked|checked[^>]*value="pending"/);
  expect(html).not.toMatch(/name="format"[^>]*checked|checked[^>]*name="format"/);
  expect(html).toContain("Save book");
});

test("a pick that is not a cover id is ignored (a valid id missing from the results gets the form with a note: hardening.test.ts)", async () => {
  const { res, html } = await page("/library/new?q=Rayuela&pick=abc");
  expect(res.status).toBe(200);
  expect(html).not.toContain("Edit and save");
  expect(html).toContain('aria-label="Rayuela, by Julio Cortázar"');
});

test("no results, empty query and Open Library failure show their messages", async () => {
  expect((await page("/library/new?q=zzzz")).html).toContain("No editions with a cover found for “zzzz”.");
  expect((await page("/library/new?q=")).html).toContain("Enter between 1 and 200 characters.");
  expect((await page(`/library/new?q=${"a".repeat(201)}`)).html).toContain("Enter between 1 and 200 characters.");
  const down = await page("/library/new?q=unavailable");
  expect(down.res.status).toBe(200);
  expect(down.html).toContain("Search is unavailable right now. Try again in a moment.");
  expect(down.html).toContain('value="unavailable"');
});

test("invalid post (empty title) re-renders with the error and every submitted value", async () => {
  const bad = GOOD.map(([k, v]): [string, string] => (k === "title" ? [k, ""] : k === "author" && v ? [k, "Julio C."] : [k, v]));
  const { res, html } = await post("/library/new?q=Rayuela&pick=1001", bad);
  expect(res.status).toBe(200);
  expect(html).toContain("Enter a title.");
  expect(html).toContain('value="Julio C."');
  expect(html).toMatch(/value="reading"[^>]*checked|checked[^>]*value="reading"/);
  expect(html).toMatch(/value="physical"[^>]*checked|checked[^>]*value="physical"/);
  const lib = await page("/library");
  expect(lib.html).not.toContain('aria-label="Rayuela,');
});

test("posting the form through the real Server Action creates the book and redirects to /library, newest first", async () => {
  const { res } = await post("/library/new?q=Rayuela&pick=1001", GOOD);
  expect(res.status).toBeGreaterThanOrEqual(300);
  expect(res.status).toBeLessThan(400);
  expect(new URL(res.headers.get("location")!, BASE).pathname).toBe("/library");
  const { html } = await page("/library");
  expect(html).toContain('aria-label="Rayuela, by Julio Cortázar. Reading, Physical.');
});

test("/library still links to /library/new", async () => {
  expect((await page("/library")).html).toContain('href="/library/new"');
});

test("results: the card offers 'Can't find it? Add it manually' after the list, keeping q", async () => {
  const { html } = await page("/library/new?q=Rayuela");
  const link = html.match(/<a[^>]*href="\/library\/new\?q=Rayuela&amp;manual=1"[^>]*>(.*?)<\/a>/)!;
  expect(link[1].replace("&#x27;", "'")).toBe("Can't find it? Add it manually");
  expect(html.indexOf(link[0])).toBeGreaterThan(html.indexOf("pick=1002"));
});

test("picked edition: it becomes the card header with a way back to the results and no 'Other editions'", async () => {
  const { html } = await page("/library/new?q=Rayuela&pick=1002");
  expect(html).toContain("Your edition");
  expect(html).toMatch(/href="\/library\/new\?q=Rayuela"[^>]*>← Change edition/);
  expect(html).not.toContain("Other editions");
  expect(html).not.toContain('aria-label="Editions found"');
});

test("manual: the required cover input sits inside the drop zone, before the form fields", async () => {
  const { html } = await page("/library/new?manual=1");
  const zone = html.indexOf("data-dropzone");
  expect(zone).toBeGreaterThan(-1);
  const input = html.slice(zone).match(/<input[^>]*type="file"[^>]*>/)![0];
  expect(input).toContain('name="cover"');
  expect(input).toContain("required");
  expect(html.indexOf('id="title"')).toBeGreaterThan(zone);
  expect(html).toContain("Add it manually");
});

test("a client navigation to /library/new from /library opens the add form inside the dialog window; a direct load is the same window over the library", async () => {
  // What the router asks for on a soft navigation: an RSC request that says where it comes from, so the @modal interception applies.
  // BookModal is a client component: its payload carries its props (the dialog's name and top bar) around the server-rendered form.
  const soft = async (path: string) => {
    const res = await fetch(BASE + path, { headers: { cookie, rsc: "1", "next-url": "/library" } });
    return (await res.text()).replaceAll("<!-- -->", "");
  };
  const win = await soft("/library/new");
  expect(win).toContain('"titleId":"add-title","label":"Add book","locked":false');
  expect(win).toContain('"id":"add-title"');
  expect(win).toContain("Add a book");
  expect(win).not.toContain("Your library");
  expect(win).not.toContain('"Reload"');
  const picked = await soft("/library/new?q=Rayuela&pick=1002");
  expect(picked).toContain('"titleId":"edit-title","label":"Add book"');
  expect(picked).toContain("\"coverId\":1002"); // the AddBookForm client component with the picked edition
  const { html } = await page("/library/new");
  expect(html).toContain('role="dialog"');
  expect(html).toContain("All books");
  expect(html).not.toContain("data-book-page");
  expect(html).not.toContain("← Your library");
  const pickedPage = (await page("/library/new?q=Rayuela&pick=1002")).html;
  expect(pickedPage).toContain('role="dialog"');
  expect(pickedPage).toContain("All books");
});
