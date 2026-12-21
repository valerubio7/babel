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

const h1 = (html: string) => html.match(/<h1[^>]*>([^<]*)<\/h1>/)?.[1];
const nav = (html: string, id: string) => {
  const tag = html.match(new RegExp(`<button[^>]*id="${id}"[^>]*>`))?.[0] ?? "";
  return { exists: tag !== "", pressed: tag.includes('aria-pressed="true"'), title: tag.match(/title="([^"]*)"/)?.[1] };
};

test("/library: sidebar, top bar, all books in newest-first DOM order, no Reading band", async () => {
  const { res, html } = await page("/library");
  expect(res.status).toBe(200);
  expect(html).toContain("Search titles and authors");
  expect(html).toContain('href="/library/new"');
  expect(html).toContain("Sign out");
  expect(h1(html)).toBe("All books");
  expect(html).toContain("32 books");
  expect(html).toContain("Sorted by date added");
  expect(html).not.toContain("Your library");
  expect(html).not.toMatch(/Reading · <[^>]*>/); // the old band heading
  expect(html).not.toContain("In your hands");
  expect(html).not.toContain('viewBox="0 0 336 72"'); // no AppHeader lockup
  // Sidebar: the logo is the only fold toggle.
  expect(html).toMatch(/<button[^>]*aria-expanded="true"[^>]*aria-controls="side-nav"[^>]*>/);
  expect(html).toContain('title="Hide sidebar"');
  expect(html).toContain("BABEL");
  expect(html.match(/aria-expanded=/g)).toHaveLength(1);
  // Nav: pressed state and counts.
  expect(nav(html, "status-all")).toEqual({ exists: true, pressed: true, title: "All books · 32" });
  expect(nav(html, "status-reading")).toEqual({ exists: true, pressed: false, title: "Reading · 3" });
  expect(nav(html, "status-pending").title).toBe("Pending · 11");
  expect(nav(html, "status-finished").title).toBe("Finished · 18");
  expect(nav(html, "format-physical").title).toBe("Physical · 25");
  expect(nav(html, "format-digital").title).toBe("Digital · 7");
  // Grid: every book, reading ones included, newest first.
  const order = ["Nuestra parte de noche", "The Left Hand of Darkness", "The Elements of Typographic Style", "Zama", "Rayuela", "Piranesi", "Ficciones"].map((t) => label(html, t));
  expect(order.every((i) => i > 0)).toBe(true);
  expect([...order].sort((a, b) => a - b)).toEqual(order);
  expect(html).toContain("Left Hand of Darkness, by Ursula K. Le Guin. Reading, Digital. Added Dec 6, 2026.");
  expect(html.match(/aria-label="[^"]*\. Added [A-Z][a-z]{2} \d+, \d{4}\."/g)).toHaveLength(32);
});

const nowCard = (html: string) => html.split("<a ").find((a) => a.includes("Now reading"))?.split("</a>")[0];

test("Now reading card: the newest reading book from all books, linking to its window", async () => {
  const all = (await page("/library")).html;
  const tag = all.match(/<a [^>]*aria-label="Nuestra parte de noche,[^>]*>/)?.[0] ?? "";
  const id = tag.match(/href="\/library\/([^"]+)"/)?.[1];
  expect(id).toBeTruthy();
  const card = nowCard(all)!;
  expect(card).toContain(`href="/library/${id}"`);
  expect(card).toContain("Nuestra parte de noche");
  expect(card).toContain("Mariana Enriquez");
  expect(card).toContain("<img");
  // It ignores the filters and the search.
  expect(nowCard((await page("/library?status=finished")).html)).toContain(`href="/library/${id}"`);
  expect(nowCard((await page("/library?q=zzzzzz")).html)).toContain(`href="/library/${id}"`);
  // No books, no card.
  expect(nowCard((await page("/library", empty.cookie)).html)).toBeUndefined();
});

test("?status= and ?format= are independent nav toggles with their own title", async () => {
  const reading = (await page("/library?status=reading")).html;
  expect(h1(reading)).toBe("Reading");
  expect(reading).toContain("Showing 3 of 32 books");
  expect(nav(reading, "status-reading").pressed).toBe(true);
  expect(nav(reading, "status-all").pressed).toBe(false);
  expect(nav(reading, "format-digital").pressed).toBe(false);
  expect(label(reading, "Zama")).toBe(-1);
  expect(label(reading, "Rayuela")).toBeGreaterThan(0);
  expect(label(reading, "Nuestra parte de noche")).toBeGreaterThan(0);
  expect(reading).not.toMatch(/Reading · <[^>]*>/);
  const digital = (await page("/library?format=digital")).html;
  expect(h1(digital)).toBe("Digital");
  expect(nav(digital, "format-digital").pressed).toBe(true);
  expect(nav(digital, "status-all").pressed).toBe(false);
  const both = (await page("/library?status=reading&format=digital")).html;
  expect(h1(both)).toBe("Reading · Digital");
  expect(both).toContain("Showing 1 of 32 books");
  expect(nav(both, "status-reading").pressed).toBe(true);
  expect(nav(both, "format-digital").pressed).toBe(true);
  expect(nav(both, "status-all").pressed).toBe(false);
  expect(label(both, "The Left Hand of Darkness")).toBeGreaterThan(0);
  expect(label(both, "Rayuela")).toBe(-1);
});

test("?status=pending renders only pending books", async () => {
  const { html } = await page("/library?status=pending");
  expect(h1(html)).toBe("Pending");
  expect(nav(html, "status-pending").pressed).toBe(true);
  expect(label(html, "Zama")).toBeGreaterThan(0);
  expect(label(html, "Piranesi")).toBe(-1);
  expect(label(html, "Rayuela")).toBe(-1);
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
  expect(nav(cortazar, "status-reading").title).toBe("Reading · 1"); // counts follow the search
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
  expect(h1(html)).toBe("Your library is empty");
  expect(html).toContain("Sign out");
  expect(html).toContain("aria-expanded"); // the shell stays
  expect(html).not.toContain("Sorted by date added");
  expect(html).not.toContain("Clear filters");
});

test("cover images: own path, intrinsic size, lazy outside the first row, and the file loads 200", async () => {
  const { html } = await page("/library");
  const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
  expect(imgs).toHaveLength(33); // 32 grid covers + the Now reading mini cover
  for (const img of imgs) {
    expect(img).toContain(`src="/covers/${ada.id}/`);
    expect(img).toMatch(/width="600"/);
    expect(img).toMatch(/height="\d+"/);
    expect(img).toContain('alt=""');
    expect(img).toContain('decoding="async"');
  }
  expect(imgs.filter((i) => i.includes('loading="lazy"')).length).toBe(32 - 6 + 1); // all but the first row; the mini cover is lazy too
  const src = imgs[0].match(/src="([^"]+)"/)![1];
  const cover = await fetch(BASE + src, { headers: { cookie: ada.cookie } });
  expect(cover.status).toBe(200);
  expect(cover.headers.get("content-type")).toBe("image/webp");
});
