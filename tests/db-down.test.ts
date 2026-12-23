import { afterAll, beforeAll, expect, test } from "bun:test";
import { cookiesOf, resetDb, signUp, startApp, stopApp } from "./helpers";

// A visitor holding a valid session cookie while Postgres is unreachable (port 1 refuses connections).
const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
let server: ReturnType<typeof Bun.spawn>;
let cookie = "";

beforeAll(async () => {
  await resetDb();
  cookie = cookiesOf(await signUp("down@example.com"));
  server = await startApp(PORT, { DATABASE_URL: "postgres://postgres:postgres@127.0.0.1:1/babel_test" });
}, 60_000);

afterAll(() => stopApp(server));

const get = (path: string) => fetch(BASE + path, { redirect: "manual", headers: { cookie } });
const loc = (res: Response) => new URL(res.headers.get("location")!, BASE).pathname;

test("with the database down, /sign-in and /sign-up still render their forms", async () => {
  for (const path of ["/sign-in", "/sign-up"]) {
    const res = await get(path);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('type="password"');
  }
});

test("with the database down, /library redirects to /sign-in", async () => {
  const res = await get("/library");
  expect(res.status).toBe(307);
  expect(loc(res)).toBe("/sign-in");
});

test("with the database down, the public home renders the Sign in and Create account links", async () => {
  const res = await get("/");
  expect(res.status).toBe(200);
  const html = await res.text();
  expect(html).toContain("Sign in");
  expect(html).toContain("Create account");
  expect(html).not.toContain("Go to your library");
});
