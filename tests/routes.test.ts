import { afterAll, beforeAll, expect, test } from "bun:test";
import { cookiesOf, hasSessionCookie, resetDb, signUp, startApp, stopApp } from "./helpers";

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

/**
 * Submit the real form like a browser without JS: replay its hidden action fields plus ours.
 * `formIndex` picks among the page's forms that carry hidden action fields (0: the email form, 1: Continue with Google).
 */
async function submitForm(path: string, fields: Record<string, string>, ip: string, extra: Record<string, string> = {}, formIndex = 0) {
  const page = await (await fetch(BASE + path, { headers: extra })).text();
  const html = [...page.matchAll(/<form[\s\S]*?<\/form>/g)].map((m) => m[0]).filter((f) => f.includes('type="hidden"'))[formIndex] ?? "";
  const form = new FormData();
  for (const m of html.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?\/?>/g)) {
    form.set(unescape(m[1]), unescape(m[2] ?? ""));
  }
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  const res = await fetch(BASE + path, {
    method: "POST",
    body: form,
    redirect: "manual",
    headers: { origin: BASE, "x-real-ip": ip, ...extra },
  });
  return { res, html: res.status === 200 ? await res.text() : "" };
}

beforeAll(async () => {
  await resetDb();
  cookie = cookiesOf(await signUp("routes@example.com"));
  server = await startApp(PORT);
}, 60_000);

afterAll(() => stopApp(server));

test("GET /library without a session redirects to /sign-in", async () => {
  const res = await get("/library");
  expect(res.status).toBe(307);
  expect(new URL(res.headers.get("location")!, BASE).pathname).toBe("/sign-in");
});

test("GET /library with a valid session returns 200 and renders the library (empty for a new account)", async () => {
  const res = await get("/library", true);
  expect(res.status).toBe(200);
  const html = await res.text();
  expect(html).toContain("Your library is empty");
  expect(html).toContain('aria-controls="side-nav"');
  expect(html).not.toContain("aria-expanded");
  expect(html).toContain("Sign out");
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

// Each test uses its own client IP so rate-limit counters (kept in the database) never interfere.
let ipSeq = 0;
const uniqueIp = () => `198.18.${Math.floor(Math.random() * 256)}.${++ipSeq % 256}`;

const SESSION_COOKIE_CLEARED = /session_token=;/;
const wrongSignIn = { email: "routes@example.com", password: "wrong-password" };
const goodSignIn = { email: "routes@example.com", password: "correct-horse" };
const redirectPath = (res: Response) => new URL(res.headers.get("location")!, BASE).pathname;

test("Continue with Google on /sign-in and /sign-up sends the browser to Google and sets the state cookie", async () => {
  for (const path of ["/sign-in", "/sign-up"]) {
    expect(await (await get(path)).text()).toContain("Continue with Google");
    const { res } = await submitForm(path, {}, uniqueIp(), {}, 1);
    expect(res.status).toBe(303);
    const google = new URL(res.headers.get("location")!);
    expect(google.origin + google.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(google.searchParams.get("client_id")).toBe("test-client-id.apps.googleusercontent.com");
    expect(cookiesOf(res)).toMatch(/state=/);
    expect(hasSessionCookie(res)).toBe(false);
  }
});

test("/sign-in?error= shows the Google message without echoing the code", async () => {
  const notLinked = await (await get("/sign-in?error=account_not_linked")).text();
  expect(notLinked).toContain("This email already has a Babel account. Sign in with your password.");
  const other = await (await get("/sign-in?error=state_mismatch")).text();
  // The URL is in Next's RSC payload; what matters is the visible alert.
  expect(other.match(/role="alert"[^>]*>([^<]*)</)?.[1]).toBe("Google sign-in did not finish. Try again.");
  expect(await (await get("/sign-in")).text()).not.toContain('role="alert"');
});

test("sign-in form: wrong password shows the mapped message and keeps the email", async () => {
  const { res, html } = await submitForm("/sign-in", wrongSignIn, uniqueIp());
  expect(res.status).toBe(200);
  expect(hasSessionCookie(res)).toBe(false);
  expect(html).toContain('role="alert"');
  expect(html).toContain("Invalid email or password.");
  expect(html).toContain('value="routes@example.com"');
});

test("sign-in form is rate limited like the HTTP endpoint (3 per 10 s per IP) and recovers after the window", async () => {
  const ip = uniqueIp();
  for (let i = 0; i < 3; i++) {
    const { html } = await submitForm("/sign-in", wrongSignIn, ip);
    expect(html).toContain("Invalid email or password.");
  }
  // 4th attempt is throttled even with the CORRECT password: no session, clear message, email kept.
  const blocked = await submitForm("/sign-in", goodSignIn, ip);
  expect(blocked.res.status).toBe(200);
  expect(hasSessionCookie(blocked.res)).toBe(false);
  expect(blocked.html).toContain("Too many attempts. Try again in a moment.");
  expect(blocked.html).toContain('value="routes@example.com"');
  // Another client IP is not affected.
  const other = await submitForm("/sign-in", goodSignIn, uniqueIp());
  expect(other.res.status).toBe(303);
  // Recovery without a wall-clock sleep: age this IP's counter past the 10 s window in the database.
  const { db } = await import("../src/db");
  const { rateLimit } = await import("../src/db/schema");
  const { like, sql } = await import("drizzle-orm");
  await db.update(rateLimit).set({ lastRequest: sql`${rateLimit.lastRequest} - 11000` }).where(like(rateLimit.key, `${ip}|%`));
  const after = await submitForm("/sign-in", goodSignIn, ip);
  expect(after.res.status).toBe(303);
  expect(redirectPath(after.res)).toBe("/library");
  expect(hasSessionCookie(after.res)).toBe(true);
}, 30_000);

test("rotating x-forwarded-for does not bypass the limit: the key is the header the proxy sets", async () => {
  const ip = uniqueIp();
  for (let i = 0; i < 3; i++) {
    const { html } = await submitForm("/sign-in", wrongSignIn, ip, { "x-forwarded-for": `192.0.2.${i + 1}` });
    expect(html).toContain("Invalid email or password.");
  }
  const blocked = await submitForm("/sign-in", goodSignIn, ip, { "x-forwarded-for": "192.0.2.99" });
  expect(blocked.html).toContain("Too many attempts. Try again in a moment.");
  expect(hasSessionCookie(blocked.res)).toBe(false);
  // Same on the public HTTP route.
  const api = await fetch(BASE + "/api/auth/sign-in/email", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost:3000", "x-real-ip": ip, "x-forwarded-for": "192.0.2.100" },
    body: JSON.stringify(goodSignIn),
  });
  expect(api.status).toBe(429);
});

test("the limit survives a server restart (stored in the database)", async () => {
  const ip = uniqueIp();
  for (let i = 0; i < 3; i++) await submitForm("/sign-in", wrongSignIn, ip);
  await stopApp(server);
  server = await startApp(PORT);
  const blocked = await submitForm("/sign-in", goodSignIn, ip);
  expect(blocked.html).toContain("Too many attempts. Try again in a moment.");
  expect(hasSessionCookie(blocked.res)).toBe(false);
}, 60_000);

test("sign-up form is rate limited too", async () => {
  const ip = uniqueIp();
  for (let i = 0; i < 3; i++) {
    const { html } = await submitForm("/sign-up", { name: "A", email: "routes@example.com", password: "whatever-pass" }, ip);
    expect(html).toContain("already exists");
  }
  const blocked = await submitForm("/sign-up", { name: "A", email: "new-one@example.com", password: "whatever-pass" }, ip);
  expect(blocked.html).toContain("Too many attempts. Try again in a moment.");
  expect(blocked.res.status).toBe(200);
});

test("sign-up form success sets the session cookie, redirects to /library and the library renders", async () => {
  const { res } = await submitForm("/sign-up", { name: "Form User", email: "form-up@example.com", password: "correct-horse" }, uniqueIp());
  expect(res.status).toBe(303);
  expect(redirectPath(res)).toBe("/library");
  expect(hasSessionCookie(res)).toBe(true);
  const page = await fetch(BASE + "/library", { headers: { cookie: cookiesOf(res) } });
  expect(page.status).toBe(200);
  expect(await page.text()).toContain("Your library is empty");
});

test("sign-out form clears the session cookie, redirects to /sign-in and the old cookie no longer works", async () => {
  const mine = cookiesOf(await signUp("form-out@example.com"));
  const { res } = await submitForm("/library", {}, uniqueIp(), { cookie: mine });
  expect(res.status).toBe(303);
  expect(redirectPath(res)).toBe("/sign-in");
  expect(res.headers.getSetCookie().join("\n")).toMatch(SESSION_COOKIE_CLEARED);
  const after = await fetch(BASE + "/library", { redirect: "manual", headers: { cookie: mine } });
  expect(after.status).toBe(307);
  expect(new URL(after.headers.get("location")!, BASE).pathname).toBe("/sign-in");
});

test("sign-out with an already-invalid session still ends at /sign-in (the proxy answers before the action runs)", async () => {
  const mine = cookiesOf(await signUp("form-gone@example.com"));
  const { db } = await import("../src/db");
  const { session, user } = await import("../src/db/schema");
  const { eq } = await import("drizzle-orm");
  // Load the page while the session exists, then drop the session row before submitting the form.
  const html = await (await fetch(BASE + "/library", { headers: { cookie: mine } })).text();
  const [owner] = await db.select().from(user).where(eq(user.email, "form-gone@example.com"));
  await db.delete(session).where(eq(session.userId, owner.id));
  const form = new FormData();
  for (const m of html.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?\/?>/g)) form.set(unescape(m[1]), unescape(m[2] ?? ""));
  const res = await fetch(BASE + "/library", { method: "POST", body: form, redirect: "manual", headers: { origin: BASE, cookie: mine } });
  expect([303, 307]).toContain(res.status);
  expect(redirectPath(res)).toBe("/sign-in");
});

test("sign-up form rejects a blank name on the server and keeps the typed values", async () => {
  const { res, html } = await submitForm("/sign-up", { name: "   ", email: "blank@example.com", password: "whatever-pass" }, uniqueIp());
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
    headers: { "content-type": "application/json", origin, "x-real-ip": "203.0.113.50" },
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
