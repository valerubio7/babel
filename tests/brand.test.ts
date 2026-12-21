import { afterAll, beforeAll, expect, test } from "bun:test";
import { cookiesOf, resetDb, signUp, startApp, stopApp } from "./helpers";

// Needs a production build first: `bun run build`.
const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
let server: ReturnType<typeof Bun.spawn>;
let cookie = "";

const LOCKUP = /<svg[^>]*(?:role="img"[^>]*aria-label="Babel"|aria-label="Babel"[^>]*role="img")/;

beforeAll(async () => {
  await resetDb();
  cookie = cookiesOf(await signUp("brand@example.com"));
  server = await startApp(PORT);
}, 60_000);

afterAll(() => stopApp(server));

test("the public home shows the Babel lockup with its accessible name", async () => {
  const html = await (await fetch(BASE + "/")).text();
  expect(html).toMatch(LOCKUP);
});

test("the add-book header shows the Babel lockup, linking to /library", async () => {
  const html = await (await fetch(BASE + "/library/new", { headers: { cookie } })).text();
  expect(html).toMatch(/<a[^>]*href="\/library"[^>]*>\s*<svg[^>]*aria-label="Babel"/);
});

test("the library sidebar shows the Babel seal and name on its fold toggle", async () => {
  const html = await (await fetch(BASE + "/library", { headers: { cookie } })).text();
  const toggle = html.match(/<button[^>]*aria-controls="side-nav"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
  expect(toggle).toMatch(LOCKUP);
  expect(toggle).toContain("BABEL");
});

test("/icon.svg is served as an SVG", async () => {
  const res = await fetch(BASE + "/icon.svg");
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toContain("image/svg+xml");
  expect(await res.text()).toContain("<svg");
});

test("the built CSS carries the accent token", async () => {
  const html = await (await fetch(BASE + "/")).text();
  const href = html.match(/href="([^"]+\.css[^"]*)"/)?.[1];
  expect(href).toBeDefined();
  const css = await (await fetch(BASE + href!)).text();
  expect(css.includes("--color-accent:#7b1e2d")).toBe(true); // boolean: a failure must not print the whole stylesheet
});

// The auth screens show the seal alone (the wordmark beside it is aria-hidden); the seal carries the name "Babel".
test("/sign-in and /sign-up show the Babel seal with its accessible name", async () => {
  for (const path of ["/sign-in", "/sign-up"]) {
    expect(await (await fetch(BASE + path)).text()).toMatch(LOCKUP);
  }
});

test("the /sign-in and /sign-up forms are named by their page heading", async () => {
  for (const path of ["/sign-in", "/sign-up"]) {
    const html = await (await fetch(BASE + path)).text();
    const id = html.match(/<form[^>]*aria-labelledby="([^"]+)"/)?.[1];
    expect(id).toBeDefined();
    expect(html).toMatch(new RegExp(`<h1[^>]*id="${id}"[^>]*>[^<]*(Sign in|Create account)`));
  }
});

test("/favicon.ico is served as an ICO for browsers without SVG icons", async () => {
  const res = await fetch(BASE + "/favicon.ico");
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toMatch(/image\/(x-icon|vnd\.microsoft\.icon)/);
  expect([...new Uint8Array(await res.arrayBuffer()).slice(0, 4)]).toEqual([0, 0, 1, 0]); // ICO header
});

test("/sign-in carries Borges' sentence as a Spanish quote with its attribution", async () => {
  const html = await (await fetch(BASE + "/sign-in")).text();
  expect(html).toMatch(/<blockquote[^>]*lang="es"[^>]*>[^<]*se compone de un número indefinido/);
  expect(html).toContain("Jorge Luis Borges");
});
