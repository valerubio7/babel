import { afterAll, beforeAll, expect, test } from "bun:test";
import { cookiesOf, hasSessionCookie, resetDb, signUp } from "./helpers";

// Needs a production build first: `bun run build` (with DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL set).
const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
let server: ReturnType<typeof Bun.spawn>;
let cookie = "";

async function get(path: string, withCookie = false) {
  return fetch(BASE + path, { redirect: "manual", headers: withCookie ? { cookie } : {} });
}

const unescape = (v: string) =>
  v.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** Submit the real form like a browser without JS: replay its hidden action fields plus ours. */
async function submitForm(path: string, fields: Record<string, string>, ip: string) {
  const html = await (await fetch(BASE + path)).text();
  const form = new FormData();
  for (const m of html.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?\/?>/g)) {
    form.set(unescape(m[1]), unescape(m[2] ?? ""));
  }
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  const res = await fetch(BASE + path, {
    method: "POST",
    body: form,
    redirect: "manual",
    headers: { origin: BASE, "x-forwarded-for": ip },
  });
  return { res, html: res.status === 200 ? await res.text() : "" };
}

beforeAll(async () => {
  await resetDb();
  cookie = cookiesOf(await signUp("routes@example.com"));
  server = Bun.spawn(["bun", "--bun", "next", "start", "-p", String(PORT), "-H", "127.0.0.1"], {
    env: { ...process.env, NODE_ENV: "production" }, // bun test sets "test", which turns off rate limiting and origin checks
    stdout: "ignore",
    stderr: "inherit",
  });
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(BASE + "/");
      return;
    } catch {
      await Bun.sleep(500);
    }
  }
  throw new Error("next start did not come up (did you run `bun run build`?)");
}, 60_000);

afterAll(() => {
  server?.kill();
});

test("GET /library without a session redirects to /sign-in", async () => {
  const res = await get("/library");
  expect(res.status).toBe(307);
  expect(new URL(res.headers.get("location")!, BASE).pathname).toBe("/sign-in");
});

test("GET /library with a valid session returns 200 and shows the user's email", async () => {
  const res = await get("/library", true);
  expect(res.status).toBe(200);
  const html = await res.text();
  expect(html).toContain("Your library");
  expect(html).toContain("routes@example.com");
});

test("GET /sign-in and /sign-up with a valid session redirect to /library", async () => {
  for (const path of ["/sign-in", "/sign-up"]) {
    const res = await get(path, true);
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!, BASE).pathname).toBe("/library");
  }
});

test("GET /sign-in and /sign-up without a session render the forms", async () => {
  for (const path of ["/sign-in", "/sign-up"]) {
    const res = await get(path);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('type="password"');
  }
});

test("a forged session cookie does not open /library", async () => {
  const res = await fetch(BASE + "/library", { redirect: "manual", headers: { cookie: "better-auth.session_token=forged.value" } });
  expect(res.status).toBe(307);
  expect(new URL(res.headers.get("location")!, BASE).pathname).toBe("/sign-in");
});

test("sign-in form: wrong password shows the mapped message and keeps the email", async () => {
  const { res, html } = await submitForm("/sign-in", { email: "routes@example.com", password: "wrong-password" }, "203.0.113.10");
  expect(res.status).toBe(200);
  expect(hasSessionCookie(res)).toBe(false);
  expect(html).toContain('role="alert"');
  expect(html).toContain("Invalid email or password.");
  expect(html).toContain('value="routes@example.com"');
});

test("sign-in form is rate limited like the HTTP endpoint (3 per 10 s per IP) and recovers after the window", async () => {
  const ip = "203.0.113.20";
  const wrong = { email: "routes@example.com", password: "wrong-password" };
  for (let i = 0; i < 3; i++) {
    const { html } = await submitForm("/sign-in", wrong, ip);
    expect(html).toContain("Invalid email or password.");
  }
  // 4th attempt is throttled even with the CORRECT password: no session, clear message, email kept.
  const blocked = await submitForm("/sign-in", { email: "routes@example.com", password: "correct-horse" }, ip);
  expect(blocked.res.status).toBe(200);
  expect(hasSessionCookie(blocked.res)).toBe(false);
  expect(blocked.html).toContain("Too many attempts. Try again in a moment.");
  expect(blocked.html).toContain('value="routes@example.com"');
  // Another client IP is not affected.
  const other = await submitForm("/sign-in", { email: "routes@example.com", password: "correct-horse" }, "203.0.113.21");
  expect(other.res.status).toBe(303);
  // After the window the same IP can sign in again.
  await Bun.sleep(10_500);
  const after = await submitForm("/sign-in", { email: "routes@example.com", password: "correct-horse" }, ip);
  expect(after.res.status).toBe(303);
  expect(new URL(after.res.headers.get("location")!, BASE).pathname).toBe("/library");
  expect(hasSessionCookie(after.res)).toBe(true);
}, 30_000);

test("sign-up form is rate limited too", async () => {
  const ip = "203.0.113.30";
  for (let i = 0; i < 3; i++) {
    const { html } = await submitForm("/sign-up", { name: "A", email: "routes@example.com", password: "whatever-pass" }, ip);
    expect(html).toContain("already exists");
  }
  const blocked = await submitForm("/sign-up", { name: "A", email: "new-one@example.com", password: "whatever-pass" }, ip);
  expect(blocked.html).toContain("Too many attempts. Try again in a moment.");
  expect(blocked.res.status).toBe(200);
});

test("sign-up form rejects a blank name on the server and keeps the typed values", async () => {
  const { res, html } = await submitForm("/sign-up", { name: "   ", email: "blank@example.com", password: "whatever-pass" }, "203.0.113.40");
  expect(res.status).toBe(200);
  expect(html).toContain("Enter your name.");
  expect(html).toContain('value="blank@example.com"');
});

test("GET /library/anything without a session redirects to /sign-in", async () => {
  const res = await get("/library/anything");
  expect(res.status).toBe(307);
  expect(new URL(res.headers.get("location")!, BASE).pathname).toBe("/sign-in");
});

// Better Auth skips origin checks under NODE_ENV=test, so these go through the real (production) server.
async function evilPost(body: Record<string, unknown>, origin: string) {
  return fetch(BASE + "/api/auth/sign-in/email", {
    method: "POST",
    headers: { "content-type": "application/json", origin, "x-forwarded-for": "203.0.113.50" },
    body: JSON.stringify({ email: "routes@example.com", password: "correct-horse", ...body }),
  });
}

test("a foreign Origin on the auth API is rejected with 403 INVALID_ORIGIN and no session", async () => {
  const res = await evilPost({}, "https://evil.example");
  expect(res.status).toBe(403);
  expect(((await res.json()) as { code: string }).code).toBe("INVALID_ORIGIN");
  expect(hasSessionCookie(res)).toBe(false);
});

test("a callbackURL on a foreign host is rejected with 403 INVALID_CALLBACK_URL and no session", async () => {
  const res = await evilPost({ callbackURL: "https://evil.example/steal" }, "http://localhost:3000");
  expect(res.status).toBe(403);
  expect(((await res.json()) as { code: string }).code).toBe("INVALID_CALLBACK_URL");
  expect(hasSessionCookie(res)).toBe(false);
});
