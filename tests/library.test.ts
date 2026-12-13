import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDb, signUpUser, startApp, stopApp, TEST_DATABASE_URL } from "./helpers";

// Needs a production build first: `bun run build` (with DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL, COVERS_DIR set).
const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
let server: ReturnType<typeof Bun.spawn>;
let dir = "";
let ada: { cookie: string; id: string };
let empty: { cookie: string; id: string };

const page = async (path: string, cookie = ada.cookie) => {
  const res = await fetch(BASE + path, { redirect: "manual", headers: { cookie } });
  return { res, html: await res.text() };
};
const label = (html: string, title: string) => html.indexOf(`aria-label="${title},`);

beforeAll(async () => {
  await resetDb();
  dir = await mkdtemp(join(tmpdir(), "babel-library-"));
  ada = await signUpUser("lib-ada@example.com");
  empty = await signUpUser("lib-empty@example.com");
  const seed = Bun.spawnSync(["bun", "scripts/seed.ts", "lib-ada@example.com"], {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL, COVERS_DIR: dir },
  });
  if (seed.exitCode !== 0) throw new Error(seed.stderr.toString());
  server = await startApp(PORT, { COVERS_DIR: dir });
}, 120_000);

afterAll(async () => {
  await stopApp(server);
  await rm(dir, { recursive: true, force: true });
});

test("signed out → redirected, no library", async () => {
  const res = await fetch(`${BASE}/library`, { redirect: "manual" });
  expect(res.status).not.toBe(200);
});

test("/library: header, Reading band, grid in newest-first DOM order", async () => {
  const { res, html } = await page("/library");
  expect(res.status).toBe(200);
  expect(html).toContain("Search titles and authors");
  expect(html).toContain('href="/library/new"');
  expect(html).toContain("Sign out");
  expect(html).toContain("Your library");
  expect(html).toContain("32 books");
  expect(html).toContain("Sorted by date added");
  expect(html).toMatch(/Reading · <[^>]*>3</);
  expect(html).toMatch(/Library · <[^>]*>29</);
  const band = ["Nuestra parte de noche", "The Left Hand of Darkness", "Rayuela"].map((t) => label(html, t));
  const grid = ["The Elements of Typographic Style", "Zama", "Piranesi", "Ficciones"].map((t) => label(html, t));
  expect([...band, ...grid].every((i) => i > 0)).toBe(true);
  expect([...band].sort((a, b) => a - b)).toEqual(band); // band: newest first
  expect(Math.max(...band)).toBeLessThan(Math.min(...grid)); // band before grid
  expect([...grid].sort((a, b) => a - b)).toEqual(grid); // grid: newest first
  expect(html).toContain("Left Hand of Darkness, by Ursula K. Le Guin. Reading, Digital. Added Dec 6, 2026.");
});

test("status pills carry counts; ?status=reading renders only the band", async () => {
  const { html } = await page("/library?status=reading");
  expect(html).toContain("Showing 3 of 32 books");
  expect(html).toMatch(/Reading · <[^>]*>3</);
  expect(html).not.toContain("Library · ");
  expect(label(html, "Zama")).toBe(-1);
  expect(label(html, "Rayuela")).toBeGreaterThan(0);
});

test("?status=pending renders only the grid", async () => {
  const { html } = await page("/library?status=pending");
  expect(html).not.toContain("Reading · ");
  expect(label(html, "Zama")).toBeGreaterThan(0);
  expect(label(html, "Piranesi")).toBe(-1);
});

test("search is server-rendered, accent- and case-insensitive, over title and authors", async () => {
  const borges = (await page("/library?q=borges")).html;
  expect(label(borges, "El Aleph")).toBeGreaterThan(0);
  expect(label(borges, "Ficciones")).toBeGreaterThan(0);
  expect(label(borges, "Zama")).toBe(-1);
  expect(borges).toContain("Showing 2 of 32 books");
  const cortazar = (await page("/library?q=cortazar")).html;
  expect(label(cortazar, "Rayuela")).toBeGreaterThan(0);
  expect(label(cortazar, "Zama")).toBe(-1);
  expect(cortazar).toMatch(/Reading · <[^>]*>1</);
  expect((await page("/library?format=digital&q=CORTÁZAR")).html).toContain("No books match these filters.");
});

test("no results → message and Clear filters", async () => {
  const { html } = await page("/library?q=zzzzzz");
  expect(html).toContain("No books match these filters.");
  expect(html).toContain("Clear filters");
  expect(html).toContain("Showing 0 of 32 books");
});

test("empty account → empty state with Add book, no filters", async () => {
  const { res, html } = await page("/library", empty.cookie);
  expect(res.status).toBe(200);
  expect(html).toContain("Your library is empty");
  expect(html).toContain('href="/library/new"');
  expect(html).not.toContain("Sorted by date added");
  expect(html).not.toContain("Clear filters");
});

test("cover images: own path, intrinsic size, lazy outside the band, and the file loads 200", async () => {
  const { html } = await page("/library");
  const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
  expect(imgs).toHaveLength(32);
  for (const img of imgs) {
    expect(img).toContain(`src="/covers/${ada.id}/`);
    expect(img).toMatch(/width="600"/);
    expect(img).toMatch(/height="\d+"/);
    expect(img).toContain('alt=""');
    expect(img).toContain('decoding="async"');
  }
  expect(imgs.filter((i) => i.includes('loading="lazy"')).length).toBe(32 - 3 - 6);
  const src = imgs[0].match(/src="([^"]+)"/)![1];
  const cover = await fetch(BASE + src, { headers: { cookie: ada.cookie } });
  expect(cover.status).toBe(200);
  expect(cover.headers.get("content-type")).toBe("image/webp");
});
