import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { hasSessionCookie, resetDb, signUpUser, startApp, stopApp } from "./helpers";

// Needs a production build first: `bun run build`. Pre-deploy hardening, through the running app over HTTP.
// Open Library is answered by tests/fake-openlibrary.ts, which logs every request (with its User-Agent) to FAKE_OL_REQUESTS;
// the server's stderr goes to a file so a test can read exactly what was logged.
const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
const MB = 1024 * 1024;
const SEARCH_LIMITED = "Too many searches. Try again in a minute.";
const SAVE_LIMITED = "You're adding books too fast. Try again in a minute.";
const RELOAD_NOTE = "We couldn't reload this edition's details. Fill them in or search again.";
const COVER_ERROR = "We couldn't get that cover. Try another edition.";
const FORMAT_ERROR = "That file isn't a supported image (JPEG, PNG, WebP, AVIF or GIF).";
let server: ReturnType<typeof Bun.spawn>;
let dir = "";
let scratch = "";
let ada = { cookie: "", id: "" };
let bob = { cookie: "", id: "" };
let db: Awaited<ReturnType<typeof resetDb>>;
const coverLog = () => join(scratch, "covers.log");
const requestLog = () => join(scratch, "requests.log");
const errLog = () => join(scratch, "stderr.log");

const page = async (path: string, cookie = ada.cookie) => {
  const res = await fetch(BASE + path, { redirect: "manual", headers: { cookie } });
  return { res, html: (await res.text()).replaceAll("<!-- -->", "").replaceAll("&#x27;", "'") };
};
const tokenOf = (html: string) => html.match(/<input[^>]*name="submissionToken"[^>]*value="([^"]+)"|<input[^>]*value="([^"]+)"[^>]*name="submissionToken"/)?.slice(1).find(Boolean) ?? "";
type Field = [string, string | File];
/** Only the email form of /sign-in (the first one): "Continue with Google" is a second form with its own action fields. */
const emailForm = (html: string) => html.slice(0, html.indexOf("</form>"));

/** Post the rendered form like a browser without JS: its hidden `$ACTION_*` inputs plus the fields. */
const post = async (path: string, fields: Field[], cookie = ada.cookie) => {
  const { html } = await page(path, cookie);
  const start = html.lastIndexOf("<form", html.indexOf('id="edit-title"'));
  const form = html.slice(start, html.indexOf("</form>", start)); // only this form: the library's sign-out form comes after the window
  const body = new FormData();
  for (const m of form.matchAll(/<input type="hidden" name="(\$ACTION[^"]*)"(?: value="([^"]*)")?/g)) body.append(m[1], (m[2] ?? "").replaceAll("&quot;", '"'));
  for (const [k, v] of fields) body.append(k, v);
  const res = await fetch(BASE + path, { method: "POST", redirect: "manual", headers: { cookie, origin: BASE }, body });
  return { res, html: (await res.text()).replaceAll("<!-- -->", "").replaceAll("&#x27;", "'") };
};
const solid = (width: number, height: number, background: string) => sharp({ create: { width, height, channels: 3, background } });
const file = (bytes: Uint8Array, name = "cover.png") => new File([bytes as BlobPart], name, { type: "image/png" });
const base = (title = "Hopscotch"): Field[] => [["title", title], ["author", "Julio Cortázar"], ["author", ""], ["status", "reading"], ["format", "digital"]];
const MANUAL = "/library/new?manual=1";
const PICKED = "/library/new?q=Rayuela&pick=1001";
const png = await solid(120, 80, "#cc3333").png().toBuffer();

const stored = async () => db.select().from((await import("../src/db/schema")).book);
const files = () => readdir(dir, { recursive: true, withFileTypes: true }).then((l) => l.filter((f) => f.isFile()).map((f) => f.name), () => [] as string[]);
const lines = async (path: string) => (await readFile(path, "utf8")).split("\n").filter(Boolean);
const searchRequests = async () => (await lines(requestLog())).map((l) => JSON.parse(l) as { url: string; ua: string | null }).filter((r) => r.url.includes("/search.json"));
const redirectsTo = (res: Response, path: string) => {
  expect(res.status).toBeGreaterThanOrEqual(300);
  expect(res.status).toBeLessThan(400);
  expect(new URL(res.headers.get("location")!, BASE).pathname).toBe(path);
};
const savePost = (cookie = ada.cookie, title = "Hopscotch") => post(MANUAL, [...base(title), ["cover", file(png)]], cookie);

beforeAll(async () => {
  db = await resetDb();
  scratch = await mkdtemp(join(tmpdir(), "babel-hardening-"));
  dir = join(scratch, "covers");
  ada = await signUpUser("hard-ada@example.com");
  bob = await signUpUser("hard-bob@example.com");
  await Promise.all([coverLog(), requestLog(), errLog()].map((p) => writeFile(p, "")));
  server = await startApp(PORT, { COVERS_DIR: dir, FAKE_OL_LOG: coverLog(), FAKE_OL_REQUESTS: requestLog() }, "./tests/fake-openlibrary.ts", errLog());
}, 120_000);
beforeEach(async () => {
  const { book, author, rateLimit } = await import("../src/db/schema");
  await db.delete(book);
  await db.delete(author);
  await db.delete(rateLimit);
  await rm(dir, { recursive: true, force: true });
  await Promise.all([coverLog(), requestLog()].map((p) => writeFile(p, "")));
});
afterAll(async () => {
  await stopApp(server);
  await rm(scratch, { recursive: true, force: true });
});

// --- S2 per-user limits ---

test("search: the 31st search in a minute shows the message in the card and never calls Open Library", async () => {
  for (let i = 0; i < 30; i++) expect((await page("/library/new?q=Rayuela")).html).not.toContain(SEARCH_LIMITED);
  expect(await searchRequests()).toHaveLength(30);
  const { res, html } = await page("/library/new?q=Rayuela");
  expect(res.status).toBe(200);
  expect(html).toContain(SEARCH_LIMITED);
  expect(html).toContain('id="search-problem"');
  expect(html).not.toContain('aria-label="Rayuela, by Julio Cortázar"');
  expect(await searchRequests()).toHaveLength(30);
}, 60_000);

test("search: the limit is per user (another user is unaffected) and a user at the limit can still save", async () => {
  for (let i = 0; i < 31; i++) await page("/library/new?q=Rayuela");
  expect((await page("/library/new?q=Rayuela")).html).toContain(SEARCH_LIMITED);
  const other = await page("/library/new?q=Rayuela", bob.cookie);
  expect(other.html).not.toContain(SEARCH_LIMITED);
  expect(other.html).toContain('aria-label="Rayuela, by Julio Cortázar"');
  redirectsTo((await savePost()).res, "/library");
}, 60_000);

test("search: a client-sent limit header is ignored (it cannot fake the verdict)", async () => {
  const res = await fetch(BASE + "/library/new?q=Rayuela", { headers: { cookie: ada.cookie, "x-babel-search-limited": "1" } });
  const html = await res.text();
  expect(html).not.toContain(SEARCH_LIMITED);
  expect(html).toContain("Rayuela");
  expect(await searchRequests()).toHaveLength(1);
});

test("save: the 11th save in a minute is refused with the form error, values kept, nothing written or downloaded", async () => {
  for (let i = 0; i < 10; i++) redirectsTo((await savePost(ada.cookie, `Book ${i}`)).res, "/library");
  expect(await stored()).toHaveLength(10);
  const before = await files();
  const { res, html } = await post(PICKED, [["coverId", "1001"], ...base("Eleventh")]);
  expect(res.status).toBe(200);
  expect(html).toContain(SAVE_LIMITED);
  expect(html).toMatch(/id="title"[^>]*value="Eleventh"|value="Eleventh"[^>]*id="title"/);
  expect(await stored()).toHaveLength(10);
  expect(await files()).toEqual(before);
  expect(await lines(coverLog())).toEqual([]);
  const upload = await savePost(ada.cookie, "Twelfth");
  expect(upload.html).toContain(SAVE_LIMITED);
  expect(await stored()).toHaveLength(10);
  redirectsTo((await savePost(bob.cookie, "Bob's")).res, "/library"); // per user
}, 60_000);

test("every Open Library request (search and cover) carries Babel/1.0 (+origin) as User-Agent", async () => {
  await page("/library/new?q=Rayuela");
  redirectsTo((await post(PICKED, [["coverId", "1001"], ...base()])).res, "/library");
  const requests = (await lines(requestLog())).map((l) => JSON.parse(l) as { url: string; ua: string | null });
  expect(requests.some((r) => r.url.includes("/search.json"))).toBe(true);
  expect(requests.some((r) => r.url.includes("covers.openlibrary.org"))).toBe(true);
  for (const r of requests) expect(r.ua).toBe("Babel/1.0 (+http://localhost:3000)");
});

// --- S3 idempotent create ---

test("the form renders a random one-time submission token, different on every render", async () => {
  const a = tokenOf((await page(MANUAL)).html);
  const b = tokenOf((await page(MANUAL)).html);
  expect(a).toMatch(/^[0-9a-f-]{36}$/);
  expect(b).not.toBe(a);
  expect(tokenOf((await page(PICKED)).html)).toMatch(/^[0-9a-f-]{36}$/);
});

test("the same token posted twice creates one book and one file; the second redirects to /library", async () => {
  const token = tokenOf((await page(MANUAL)).html);
  const fields: Field[] = [...base(), ["submissionToken", token], ["cover", file(png)]];
  redirectsTo((await post(MANUAL, fields)).res, "/library");
  const again = await post(MANUAL, fields);
  redirectsTo(again.res, "/library");
  const rows = await stored();
  expect(rows).toHaveLength(1);
  expect(await files()).toHaveLength(1);
  expect(rows[0].coverKey.endsWith((await files())[0])).toBe(true);
});

test("a concurrent double post with the same token creates one book and leaves no orphan file", async () => {
  const token = tokenOf((await page(PICKED)).html);
  const fields: Field[] = [["coverId", "1001"], ...base(), ["submissionToken", token]];
  const results = await Promise.all([post(PICKED, fields), post(PICKED, fields)]);
  for (const { res } of results) redirectsTo(res, "/library");
  expect(await stored()).toHaveLength(1);
  expect(await files()).toHaveLength(1);
});

test("a validation error keeps the token in the re-rendered form and the corrected resubmit succeeds once", async () => {
  const token = tokenOf((await page(MANUAL)).html);
  const bad = await post(MANUAL, [...base(""), ["submissionToken", token], ["cover", file(png)]]);
  expect(bad.html).toContain("Enter a title.");
  expect(tokenOf(bad.html)).toBe(token);
  await expect(stored()).resolves.toHaveLength(0);
  const good: Field[] = [...base("Fixed"), ["submissionToken", token], ["cover", file(png)]];
  redirectsTo((await post(MANUAL, good)).res, "/library");
  redirectsTo((await post(MANUAL, good)).res, "/library");
  expect((await stored()).map((b) => b.title)).toEqual(["Fixed"]);
});

test("a token is per user: another user posting the same token still creates their own book", async () => {
  const token = tokenOf((await page(MANUAL)).html);
  const fields: Field[] = [...base(), ["submissionToken", token], ["cover", file(png)]];
  redirectsTo((await post(MANUAL, fields)).res, "/library");
  redirectsTo((await post(MANUAL, fields, bob.cookie)).res, "/library");
  expect((await stored()).map((b) => b.userId).sort()).toEqual([ada.id, bob.id].sort());
});

// --- S4 logs ---

const errLines = async (needle: string) => (await lines(errLog())).filter((l) => l.includes(needle));

test("a cover download failure is logged once with status and host only", async () => {
  const before = (await errLines("Cover download failed")).length;
  const { html } = await post(PICKED, [["coverId", "1404"], ...base("Secret Title")]);
  expect(html).toContain(COVER_ERROR);
  await Bun.sleep(200);
  const logged = (await errLines("Cover download failed")).slice(before);
  expect(logged).toHaveLength(1);
  expect(logged[0]).toContain("status 404");
  expect(logged[0]).toContain("covers.openlibrary.org");
  for (const secret of ["?", "default=false", "1404", "Secret Title", "Cortázar", ada.id, dir, ada.cookie.split("=")[1].slice(0, 12)]) expect(logged[0]).not.toContain(secret);
});

test("an upload decode failure is logged once without the file name, path or the user's input", async () => {
  const before = (await errLines("Upload decode failed")).length;
  const { html } = await post(MANUAL, [...base("Secret Title"), ["cover", file(crypto.getRandomValues(new Uint8Array(2000)), "my-secret-name.png")]]);
  expect(html).toContain(FORMAT_ERROR);
  await Bun.sleep(200);
  const logged = (await errLines("Upload decode failed")).slice(before);
  expect(logged).toHaveLength(1);
  for (const secret of ["my-secret-name", "Secret Title", "Cortázar", ada.id, dir, scratch]) expect(logged[0]).not.toContain(secret);
});

// --- S5 picked form survives Open Library failures ---

test("pick with Open Library down still renders the edit form from the cover id, with the note", async () => {
  const { res, html } = await page("/library/new?q=unavailable&pick=1001");
  expect(res.status).toBe(200);
  expect(html).toContain("Edit and save");
  expect(html).toContain(RELOAD_NOTE);
  expect(html).toMatch(/name="coverId"[^>]*value="1001"|value="1001"[^>]*name="coverId"/);
  expect(html).toContain("https://covers.openlibrary.org/b/id/1001-M.jpg");
  expect(html).not.toContain("Search is unavailable");
});

test("a pick that is not in the results renders the form with the note; a non-numeric pick is ignored", async () => {
  const unknown = await page("/library/new?q=Rayuela&pick=999");
  expect(unknown.html).toContain("Edit and save");
  expect(unknown.html).toContain(RELOAD_NOTE);
  expect(unknown.html).toContain("999-M.jpg");
  const garbage = await page("/library/new?q=Rayuela&pick=abc");
  expect(garbage.html).not.toContain("Edit and save");
  expect(garbage.html).toContain('aria-label="Rayuela, by Julio Cortázar"');
});

test("a rejected submit while Open Library is down re-renders the form with the typed values", async () => {
  const { res, html } = await post("/library/new?q=unavailable&pick=1001", [["coverId", "1001"], ...base("")]);
  expect(res.status).toBe(200);
  expect(html).toContain("Enter a title.");
  expect(html).toContain("Edit and save");
  expect(html).toContain(RELOAD_NOTE);
  expect(html).toContain('value="Julio Cortázar"');
});

// --- S6 body limit on unauthenticated actions ---

const signInBody = (padding = 0) => {
  const body = new FormData();
  body.set("email", "hard-ada@example.com");
  body.set("password", "correct-horse");
  if (padding) body.set("pad", "x".repeat(padding));
  return body;
};

test("POST /sign-in or /sign-up with a body over the small limit is refused with 413 before it is read", async () => {
  for (const path of ["/sign-in", "/sign-up"]) {
    const res = await fetch(BASE + path, { method: "POST", redirect: "manual", headers: { origin: BASE }, body: signInBody(5 * MB) });
    expect(res.status).toBe(413);
    expect(hasSessionCookie(res)).toBe(false);
  }
});

test("POST /sign-in without a Content-Length (chunked) is refused with 413", async () => {
  const stream = new ReadableStream({ start: (c) => (c.enqueue(new TextEncoder().encode("email=a")), c.close()) });
  const res = await fetch(BASE + "/sign-in", { method: "POST", redirect: "manual", headers: { origin: BASE, "content-type": "application/x-www-form-urlencoded" }, body: stream, duplex: "half" } as RequestInit);
  expect(res.status).toBe(413);
});

test("a normal sign-in form post still works, and uploads on /library/new keep their 5 MB window", async () => {
  const html = emailForm(await (await fetch(BASE + "/sign-in")).text());
  const body = new FormData();
  for (const m of html.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?\/?>/g)) body.set(m[1].replaceAll("&quot;", '"'), (m[2] ?? "").replaceAll("&quot;", '"'));
  body.set("email", "hard-ada@example.com");
  body.set("password", "correct-horse");
  const res = await fetch(BASE + "/sign-in", { method: "POST", redirect: "manual", headers: { origin: BASE, "x-real-ip": `198.18.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 256)}` }, body });
  expect(res.status).toBe(303);
  expect(hasSessionCookie(res)).toBe(true);
  const big = new Uint8Array(4 * MB);
  big.set(png);
  redirectsTo((await post(MANUAL, [...base(), ["cover", file(big)]])).res, "/library");
});

// --- verifier fixes ---

const fresh = () => signUpUser(`fresh-${crypto.randomUUID()}@example.com`);
const stderrText = () => readFile(errLog(), "utf8");

test("limiter: 20 parallel first-ever saves by a fresh user give no 5xx, exactly 10 books and 10 limit responses", async () => {
  for (let round = 0; round < 5; round++) { // the race is timing-dependent: several fresh users
    const user = await fresh();
    const { html: form } = await page(MANUAL, user.cookie); // render once, then fire all posts at the same instant
    const actionFields = [...form.slice(form.lastIndexOf("<form", form.indexOf('id="edit-title"')), form.indexOf("</form>", form.indexOf('id="edit-title"'))).matchAll(/<input type="hidden" name="(\$ACTION[^"]*)"(?: value="([^"]*)")?/g)];
    const results = await Promise.all(
      Array.from({ length: 20 }, async (_, i) => {
        const body = new FormData();
        for (const m of actionFields) body.append(m[1], (m[2] ?? "").replaceAll("&quot;", '"'));
        for (const [k, v] of [...base(`Race ${i}`), ["submissionToken", crypto.randomUUID()], ["cover", file(png)]] as Field[]) body.append(k, v);
        const res = await fetch(BASE + MANUAL, { method: "POST", redirect: "manual", headers: { cookie: user.cookie, origin: BASE }, body });
        return { res, html: (await res.text()).replaceAll("&#x27;", "'") };
      }),
    );
    expect(results.filter((r) => r.res.status >= 500)).toHaveLength(0);
    expect(results.filter((r) => r.res.status >= 300 && r.res.status < 400)).toHaveLength(10);
    expect(results.filter((r) => r.html.includes(SAVE_LIMITED))).toHaveLength(10);
    expect((await stored()).filter((b) => b.userId === user.id)).toHaveLength(10);
  }
  expect(await stderrText()).not.toContain("rate_limit_pkey");
}, 120_000);

test("limiter: 50 parallel first-ever searches by a fresh user allow exactly 30 (atomic count)", async () => {
  const user = await fresh();
  const pages = await Promise.all(Array.from({ length: 50 }, () => page("/library/new?q=Rayuela", user.cookie)));
  expect(pages.filter((p) => p.html.includes(SEARCH_LIMITED))).toHaveLength(20);
  expect(await searchRequests()).toHaveLength(30);
});

test("limiter table broken: a save returns the generic form error (nothing written, no user id or key logged); search fails open", async () => {
  const { sql } = await import("drizzle-orm");
  await db.execute(sql`ALTER TABLE rate_limit RENAME TO rate_limit_off`);
  try {
    const save = await savePost(ada.cookie, "Broken limiter");
    expect(save.res.status).toBe(200);
    expect(save.html).toContain("We couldn't save the book. Try again.");
    expect(save.html).toMatch(/id="title"[^>]*value="Broken limiter"|value="Broken limiter"[^>]*id="title"/);
    expect(await stored()).toHaveLength(0);
    expect(await files()).toEqual([]);
    const search = await page("/library/new?q=Rayuela");
    expect(search.html).toContain('aria-label="Rayuela, by Julio Cortázar"');
    await Bun.sleep(200);
    const err = await stderrText();
    expect(err).toContain("Search limit failed: 42P01");
    expect(err).not.toContain(ada.id);
    expect(err).not.toContain("book-save|");
  } finally {
    await db.execute(sql`ALTER TABLE rate_limit_off RENAME TO rate_limit`);
  }
});

test("proxy body cap: a body just over proxyClientMaxBodySize gets 413, the server stays healthy and a 4.4 MB upload still saves", async () => {
  const over = await fetch(BASE + "/sign-in", { method: "POST", redirect: "manual", headers: { origin: BASE }, body: signInBody(6 * MB + 1024) });
  expect(over.status).toBe(413);
  await Bun.sleep(200);
  expect(await stderrText()).toMatch(/exceed.*(body|limit)|body.*exceed/i); // Next's own warning: the buffer stopped at the cap
  const html = emailForm(await (await fetch(BASE + "/sign-in")).text());
  const body = new FormData();
  for (const m of html.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?\/?>/g)) body.set(m[1].replaceAll("&quot;", '"'), (m[2] ?? "").replaceAll("&quot;", '"'));
  body.set("email", "hard-ada@example.com");
  body.set("password", "correct-horse");
  const ok = await fetch(BASE + "/sign-in", { method: "POST", redirect: "manual", headers: { origin: BASE, "x-real-ip": `198.18.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 256)}` }, body });
  expect(ok.status).toBe(303);
  const big = new Uint8Array(4.4 * MB);
  big.set(png);
  redirectsTo((await post(MANUAL, [...base(), ["cover", file(big)]])).res, "/library");
});

/** Submit the no-JS sign-in form: its hidden `$ACTION_*` inputs plus the credentials, with or without the proxy's client IP header. */
const signInForm = async (ip?: string) => {
  const html = emailForm(await (await fetch(BASE + "/sign-in")).text());
  const body = new FormData();
  for (const m of html.matchAll(/<input type="hidden" name="(\$ACTION[^"]*)"(?: value="([^"]*)")?/g)) body.append(m[1], (m[2] ?? "").replaceAll("&quot;", '"'));
  body.append("email", "hard-ada@example.com");
  body.append("password", "wrong-password");
  const res = await fetch(BASE + "/sign-in", { method: "POST", redirect: "manual", headers: { origin: BASE, ...(ip ? { "x-real-ip": ip } : {}) }, body });
  return (await res.text()).replaceAll("&#x27;", "'");
};

test("throttled sign-ins are logged, naming the shared counter when the proxy's client IP header is missing", async () => {
  const before = (await errLines("Sign-in or sign-up throttled")).length; // the log file is shared by the whole file
  for (const ip of [undefined, "198.51.100.7"]) {
    for (let i = 0; i < 3; i++) expect(await signInForm(ip)).toContain("Invalid email or password.");
    expect(await signInForm(ip)).toContain("Too many attempts. Try again in a moment.");
  }
  await Bun.sleep(200); // let the server flush stderr
  const throttled = (await errLines("Sign-in or sign-up throttled")).slice(before);
  expect(throttled).toHaveLength(2);
  expect(throttled[0]).toContain("shared counter: no x-real-ip header");
  expect(throttled[1]).toContain("one client IP");
  expect(throttled[1]).not.toContain("198.51.100.7"); // the address itself is not logged
});
