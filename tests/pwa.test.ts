import { afterAll, beforeAll, expect, test } from "bun:test";
import sharp from "sharp";
import { startApp, stopApp } from "./helpers";

// Needs a production build first: `bun run build`.
const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
let server: ReturnType<typeof Bun.spawn>;

beforeAll(async () => {
  server = await startApp(PORT);
}, 60_000);

afterAll(() => stopApp(server));

type Icon = { src: string; sizes: string; type: string; purpose?: string };

test("the web app manifest makes Babel installable as a standalone app that opens the library", async () => {
  const res = await fetch(BASE + "/manifest.webmanifest");
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toContain("application/manifest+json");
  const m = await res.json();
  expect(m).toMatchObject({ name: "Babel", short_name: "Babel", start_url: "/library", display: "standalone", background_color: "#1b1714", theme_color: "#1b1714" });
  const icons: Icon[] = m.icons;
  expect(icons.map((i) => `${i.sizes} ${i.purpose ?? "any"}`).sort()).toEqual(["192x192 any", "512x512 any", "512x512 maskable"]);
});

test("every manifest icon is a PNG of its declared size, and the maskable one is opaque", async () => {
  const icons: Icon[] = (await (await fetch(BASE + "/manifest.webmanifest")).json()).icons;
  for (const icon of icons) {
    const res = await fetch(BASE + icon.src);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("image/png");
    const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
    expect(`${meta.width}x${meta.height}`).toBe(icon.sizes);
    if (icon.purpose === "maskable") expect((await sharp(Buffer.from(await (await fetch(BASE + icon.src)).arrayBuffer())).stats()).isOpaque).toBe(true);
  }
});

test("pages link the manifest, the theme color and an opaque 180px apple touch icon", async () => {
  const html = await (await fetch(BASE + "/sign-in")).text();
  expect(html).toMatch(/<link rel="manifest" href="\/manifest\.webmanifest"/);
  expect(html).toMatch(/<meta name="theme-color" content="#1b1714"/);
  const href = html.match(/<link rel="apple-touch-icon" href="([^"]+)"/)?.[1];
  expect(href).toBeDefined();
  const png = Buffer.from(await (await fetch(BASE + href!)).arrayBuffer());
  const meta = await sharp(png).metadata();
  expect(`${meta.width}x${meta.height}`).toBe("180x180");
  expect((await sharp(png).stats()).isOpaque).toBe(true); // iOS paints transparent corners black
});
