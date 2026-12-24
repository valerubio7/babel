import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { resetDb, signUpUser, startApp, stopApp } from "./helpers";

// Needs a production build first: `bun run build`. Posts the real Server Action over HTTP as a browser without JS does
// (multipart, the rendered `$ACTION_*` inputs). Open Library is answered by tests/fake-openlibrary.ts, which also logs
// every covers.openlibrary.org request to FAKE_OL_LOG so a test can prove a cover was (not) downloaded.
const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
const MB = 1024 * 1024;
const FORMAT_ERROR = "That file isn't a supported image (JPEG, PNG, WebP, AVIF or GIF).";
const SIZE_ERROR = "That image is larger than 5 MB.";
const NEITHER_ERROR = "Choose an edition or upload a cover image.";
let server: ReturnType<typeof Bun.spawn>;
let dir = "";
let log = "";
let ada = { cookie: "", id: "" };
let bob = { cookie: "", id: "" };
let db: Awaited<ReturnType<typeof resetDb>>;

const solid = (width: number, height: number, background: string) => sharp({ create: { width, height, channels: 3, background } });
const text = (s: string) => new TextEncoder().encode(s);
const page = async (path: string, cookie = ada.cookie) => {
  const res = await fetch(BASE + path, { redirect: "manual", headers: { cookie } });
  return { res, html: (await res.text()).replaceAll("<!-- -->", "").replaceAll("&#x27;", "'") };
};
type Field = [string, string | File];
/** Post the rendered form like a browser without JS: its hidden `$ACTION_*` inputs plus the fields. */
const post = async (path: string, fields: Field[], cookie = ada.cookie, formCookie = ada.cookie) => {
  const { html } = await page(path, formCookie);
  const start = html.lastIndexOf("<form", html.indexOf('id="edit-title"'));
  const form = html.slice(start, html.indexOf("</form>", start)); // only this form: the library's sign-out form comes after the window
  const body = new FormData();
  for (const m of form.matchAll(/<input type="hidden" name="(\$ACTION[^"]*)"(?: value="([^"]*)")?/g)) body.append(m[1], (m[2] ?? "").replaceAll("&quot;", '"'));
  for (const [k, v] of fields) body.append(k, v);
  const res = await fetch(BASE + path, { method: "POST", redirect: "manual", headers: { cookie, origin: BASE }, body });
  return { res, html: (await res.text()).replaceAll("&#x27;", "'") };
};
const file = (bytes: Uint8Array, name = "cover.png", type = "image/png") => new File([bytes as BlobPart], name, { type });
const base = (extra: Field[] = []): Field[] => [
  ...([["title", "Hopscotch"], ["author", "Julio Cortázar"], ["author", ""], ["status", "reading"], ["format", "digital"]] as Field[]).filter(([k]) => k !== "title" || !extra.some(([x]) => x === "title")),
  ...extra,
];
const MANUAL = "/library/new?manual=1";
const PICKED = "/library/new?q=Rayuela&pick=1001";

const stored = async () => db.select().from((await import("../src/db/schema")).book);
const files = () => readdir(dir, { recursive: true, withFileTypes: true }).then((l) => l.filter((f) => f.isFile()).map((f) => f.name), () => [] as string[]);
const coverRequests = async () => (await readFile(log, "utf8")).split("\n").filter(Boolean);
const readCover = async (key: string) => readFile(join(dir, ...key.split("/")));
/** The colour of the stored cover, averaged to one pixel (WebP is lossy, so compare with a tolerance). */
const centre = async (buf: Uint8Array) => [...(await sharp(buf).resize(1, 1).removeAlpha().raw().toBuffer())];
const near = (got: number[], want: number[]) => got.every((c, i) => Math.abs(c - want[i]) <= 12);
const expectNothingWritten = async () => {
  expect(await stored()).toHaveLength(0);
  expect(await files()).toEqual([]);
};
const redirectsTo = (res: Response, path: string) => {
  expect(res.status).toBeGreaterThanOrEqual(300);
  expect(res.status).toBeLessThan(400);
  expect(new URL(res.headers.get("location")!, BASE).pathname).toBe(path);
};
const titleValue = (html: string, value: string) => new RegExp(`id="title"[^>]*value="${value}"|value="${value}"[^>]*id="title"`).test(html);

beforeAll(async () => {
  db = await resetDb();
  dir = await mkdtemp(join(tmpdir(), "babel-upload-"));
  log = join(dir, "..", `babel-upload-${process.pid}.log`);
  ada = await signUpUser("upload-ada@example.com");
  bob = await signUpUser("upload-bob@example.com");
  await writeFile(log, "");
  server = await startApp(PORT, { COVERS_DIR: dir, FAKE_OL_LOG: log }, "./tests/fake-openlibrary.ts");
}, 120_000);
beforeEach(async () => {
  const { book, author } = await import("../src/db/schema");
  await db.delete(book);
  await db.delete(author);
  await db.delete((await import("../src/db/schema")).rateLimit); // this file saves more than 10 books a minute as one user
  await rm(dir, { recursive: true, force: true });
  await writeFile(log, "");
});
afterAll(async () => {
  await stopApp(server);
  await rm(dir, { recursive: true, force: true });
  await rm(log, { force: true });
});

test("manual add: a PNG becomes our WebP, the book is created and appears first in /library", async () => {
  const png = await solid(120, 80, "#cc3333").png().toBuffer();
  const { res } = await post(MANUAL, base([["cover", file(png)]]));
  redirectsTo(res, "/library");
  const rows = await stored();
  expect(rows).toHaveLength(1);
  const [row] = rows;
  expect(row).toMatchObject({ userId: ada.id, title: "Hopscotch", status: "reading", format: "digital", coverWidth: 120, coverHeight: 80 });
  expect(row.coverKey).toMatch(new RegExp(`^${ada.id}/${row.id}-[0-9a-f]{16}\\.webp$`));
  const bytes = await readCover(row.coverKey);
  expect(await sharp(bytes).metadata()).toMatchObject({ format: "webp", width: 120, height: 80 });
  expect(near(await centre(bytes), [0xcc, 0x33, 0x33])).toBe(true);
  expect(await files()).toHaveLength(1);
  expect(await coverRequests()).toEqual([]);
  const { html } = await page("/library");
  expect(html).toContain('aria-label="Hopscotch, by Julio Cortázar. Reading, Digital.');
});

test("manual add: an EXIF-rotated JPEG is stored upright and at most 800 px wide", async () => {
  const jpeg = await solid(1600, 800, "#3366cc").jpeg().withMetadata({ orientation: 6 }).toBuffer(); // displays as 800x1600
  const { res } = await post(MANUAL, base([["cover", file(jpeg, "p.jpg", "image/jpeg")]]));
  redirectsTo(res, "/library");
  const [row] = await stored();
  expect([row.coverWidth, row.coverHeight]).toEqual([800, 1600]);
  const meta = await sharp(await readCover(row.coverKey)).metadata();
  expect([meta.format, meta.width, meta.height]).toEqual(["webp", 800, 1600]);
  const wide = await solid(2000, 1000, "#3366cc").jpeg().toBuffer(); // no orientation: scaled down to 800 wide
  redirectsTo((await post(MANUAL, base([["title", "Wide"], ["cover", file(wide)]]))).res, "/library");
  expect((await stored()).find((b) => b.title === "Wide")).toMatchObject({ coverWidth: 800, coverHeight: 400 });
});

test("picked edition + own image: the upload is stored, not the Open Library cover, and no cover is requested", async () => {
  const own = await solid(200, 100, "#33cc33").png().toBuffer();
  const { res } = await post(PICKED, [["coverId", "1001"], ...base([["cover", file(own)]])]);
  redirectsTo(res, "/library");
  const [row] = await stored();
  expect([row.coverWidth, row.coverHeight]).toEqual([200, 100]); // the fake Open Library cover is 300x450 blue
  expect(near(await centre(await readCover(row.coverKey)), [0x33, 0xcc, 0x33])).toBe(true);
  expect(await coverRequests()).toEqual([]);
});

test("picked edition with an empty file input still downloads the Open Library cover (previous behaviour)", async () => {
  const { res } = await post(PICKED, [["coverId", "1001"], ...base([["cover", file(new Uint8Array())]])]);
  redirectsTo(res, "/library");
  const [row] = await stored();
  expect([row.coverWidth, row.coverHeight]).toEqual([300, 450]);
  expect(await coverRequests()).toHaveLength(1);
});

test("neither a cover id nor a file: the field error, the values are kept, nothing is written", async () => {
  const { res, html } = await post(MANUAL, base([["title", "Kept title"]]));
  expect(res.status).toBe(200);
  expect(html).toContain(NEITHER_ERROR);
  expect(titleValue(html, "Kept title")).toBe(true);
  expect(html).toContain('value="Julio Cortázar"');
  await expectNothingWritten();
});

test("after a validation error the form says the file must be chosen again", async () => {
  const png = await solid(40, 40, "#000000").png().toBuffer();
  const { html } = await post(MANUAL, [...base().filter(([k]) => k !== "title"), ["title", ""], ["cover", file(png)]]);
  expect(html).toContain("Enter a title.");
  expect(html).toContain("Choose the image file again");
  await expectNothingWritten();
});

test("5 MB exactly is accepted; 5 MB + 1 byte is refused by our check (under the 6 MB body limit) with nothing written", async () => {
  const png = await solid(64, 64, "#996633").png().toBuffer();
  const padded = (size: number) => {
    const out = new Uint8Array(size);
    out.set(png); // zero bytes after IEND: still a decodable PNG
    return out;
  };
  const over = await post(MANUAL, base([["cover", file(padded(5 * MB + 1))]]));
  expect(over.res.status).toBe(200);
  expect(over.html).toContain(SIZE_ERROR);
  expect(titleValue(over.html, "Hopscotch")).toBe(true);
  await expectNothingWritten();

  const exact = await post(MANUAL, base([["cover", file(padded(5 * MB))]]));
  redirectsTo(exact.res, "/library");
  expect(await stored()).toHaveLength(1);
});

test("a body over the 6 MB Server Action limit is rejected by Next before the action runs (a generic 500 page); nothing is written", async () => {
  const { res } = await post(MANUAL, base([["cover", file(new Uint8Array(7 * MB))]]));
  expect(res.status).toBe(500); // Next throws "Body exceeded 6mb limit." and renders its error page
  expect(await coverRequests()).toEqual([]);
  await expectNothingWritten();
});

const png = await solid(300, 200, "#336699").png().toBuffer();
const svg = text('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>');
const truncated = (await solid(600, 600, "#336699").jpeg().toBuffer()).subarray(0, 300);
const bomb = await solid(8000, 8000, "#336699").png().toBuffer(); // 64 MP in a small file
const rejected: [string, Uint8Array, string, string][] = [
  ["SVG", svg, "a.svg", "image/svg+xml"],
  ["SVG declared as image/png", svg, "a.png", "image/png"],
  ["HTML renamed .jpg", text("<html><script>alert(1)</script></html>"), "a.jpg", "image/jpeg"],
  ["a PDF", text("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"), "a.pdf", "application/pdf"],
  ["a truncated JPEG", truncated, "a.jpg", "image/jpeg"],
  ["a >50 MP pixel bomb", bomb, "a.png", "image/png"],
  ["random bytes", crypto.getRandomValues(new Uint8Array(2000)), "a.png", "image/png"],
];
test.each(rejected)("%s is refused with the format error, nothing written, no orphan file", async (_name, bytes, name, type) => {
  const { res, html } = await post(MANUAL, base([["cover", file(bytes, name, type)]]));
  expect(res.status).toBe(200);
  expect(html).toContain(FORMAT_ERROR);
  expect(titleValue(html, "Hopscotch")).toBe(true);
  expect(html).toContain("Choose the image file again");
  await expectNothingWritten();
});

test("the declared type is ignored: a JPEG sent as image/png is accepted and stored as WebP", async () => {
  const jpeg = await solid(90, 60, "#336699").jpeg().toBuffer();
  const { res } = await post(MANUAL, base([["cover", file(jpeg, "x.png", "image/png")]]));
  redirectsTo(res, "/library");
  const [row] = await stored();
  expect((await sharp(await readCover(row.coverKey)).metadata()).format).toBe("webp");
});

test("WebP, TIFF and GIF uploads are accepted; an animated GIF keeps only its first frame", async () => {
  const raw = Buffer.alloc(40 * 80 * 3, 0);
  raw.fill(255, 40 * 40 * 3); // frame 1 black, frame 2 white
  const gif = await sharp(raw, { raw: { width: 40, height: 80, channels: 3, pageHeight: 40 } } as never).gif().toBuffer();
  const webp = await solid(30, 30, "#336699").webp().toBuffer();
  const tiff = await solid(30, 30, "#336699").tiff().toBuffer();
  for (const bytes of [webp, tiff, gif]) redirectsTo((await post(MANUAL, base([["cover", file(bytes)]]))).res, "/library");
  const rows = await stored();
  expect(rows).toHaveLength(3);
  const animated = rows.find((r) => r.coverWidth === 40)!;
  expect(animated.coverHeight).toBe(40); // one frame, not the 40x80 strip
  expect(near(await centre(await readCover(animated.coverKey)), [0, 0, 0])).toBe(true);
});

test("a NUL character in the title or an author is a field error before anything is downloaded or decoded", async () => {
  const t = await post(PICKED, [["coverId", "1001"], ...base().map(([k, v]): Field => (k === "title" ? [k, "Ray\u0000uela"] : [k, v]))]);
  expect(t.res.status).toBe(200);
  expect(t.html).toContain("The title can't contain a null character.");
  const a = await post(MANUAL, [...base().filter(([k]) => k !== "author"), ["author", "Julio\u0000"], ["cover", file(png)]]);
  expect(a.res.status).toBe(200);
  expect(a.html).toContain("Authors can't contain a null character.");
  expect(await coverRequests()).toEqual([]);
  await expectNothingWritten();
});

test("the book belongs to the session user: another user never sees it", async () => {
  await post(MANUAL, base([["cover", file(png)], ["userId", bob.id]]));
  expect((await stored()).map((b) => b.userId)).toEqual([ada.id]);
  expect((await page("/library", bob.cookie)).html).not.toContain('aria-label="Hopscotch');
  expect((await page("/library", ada.cookie)).html).toContain('aria-label="Hopscotch');
});

test("without a session the upload goes to /sign-in and nothing is written", async () => {
  const { res } = await post(MANUAL, base([["cover", file(png)]]), "", ada.cookie); // the form came from a signed-in page
  redirectsTo(res, "/sign-in");
  await expectNothingWritten();
});

test("/library/new offers 'Add it manually' with no results and under the results, keeping q", async () => {
  const none = await page("/library/new?q=zzzz");
  expect(none.html).toContain('href="/library/new?q=zzzz&amp;manual=1"');
  expect(none.html).toContain("Add it manually");
  expect(none.html).not.toContain("coming later");
  const some = await page("/library/new?q=Rayuela");
  expect(some.html).toContain('href="/library/new?q=Rayuela&amp;manual=1"');
});

test("manual form: empty title (or q), one empty author row, status/format and a required image input with its hint", async () => {
  const { res, html } = await page(MANUAL);
  expect(res.status).toBe(200);
  expect(html).toContain('id="edit-title"');
  expect(html).not.toContain('name="coverId"');
  expect([...html.matchAll(/name="author"[^>]*value="([^"]*)"/g)].map((m) => m[1])).toEqual([""]);
  expect(titleValue(html, "")).toBe(true);
  const input = html.match(/<input[^>]*type="file"[^>]*>/)![0];
  expect(input).toContain('name="cover"');
  expect(input).toContain('accept="image/*"');
  expect(input).toContain("required");
  expect(html).toContain("Cover image");
  expect(html).toContain("JPEG, PNG, WebP, AVIF or GIF, up to 5 MB.");
  expect(titleValue((await page("/library/new?manual=1&q=Rayuela")).html, "Rayuela")).toBe(true);
  expect(titleValue((await page("/library/new?manual=1&q=978-84-376-0494-7")).html, "")).toBe(true);
});

test("picked form: an optional 'Use my own image instead' input next to the hidden cover id", async () => {
  const { html } = await page(PICKED);
  const input = html.match(/<input[^>]*type="file"[^>]*>/)![0];
  expect(input).toContain('name="cover"');
  expect(input).toContain('accept="image/*"');
  expect(input).not.toContain("required");
  expect(html).toContain("Use my own image instead");
  expect(html).toContain("JPEG, PNG, WebP, AVIF or GIF, up to 5 MB.");
  expect(html).toContain('name="coverId"');
});
