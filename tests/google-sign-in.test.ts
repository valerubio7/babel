import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { authFetch, cookiesOf, getSessionUser, ORIGIN, resetDb, signUp } from "./helpers";

// Only Google's token endpoint is faked: Better Auth exchanges the code there and decodes the returned id_token.
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const realFetch = globalThis.fetch;
let profile: { sub: string; email: string; email_verified: boolean; name: string };

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
beforeAll(() => {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url !== TOKEN_URL) return realFetch(input, init);
    const idToken = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({ iss: "https://accounts.google.com", aud: "test-client-id.apps.googleusercontent.com", ...profile })}.sig`;
    return Response.json({ access_token: "access", id_token: idToken, token_type: "Bearer", expires_in: 3600 });
  }) as typeof fetch;
});
afterAll(() => {
  globalThis.fetch = realFetch;
});
beforeEach(async () => {
  await resetDb();
});

/** What the "Continue with Google" action sends: start the flow, then come back from Google with a code. */
async function googleFlow() {
  const start = await authFetch("/sign-in/social", { body: { provider: "google", callbackURL: "/library", errorCallbackURL: "/sign-in" } });
  expect(start.status).toBe(200);
  const { url } = (await start.json()) as { url: string };
  const google = new URL(url);
  const state = google.searchParams.get("state")!;
  const callback = await authFetch(`/callback/google?code=test-code&state=${state}`, { cookie: cookiesOf(start) });
  return { google, callback, location: new URL(callback.headers.get("location") ?? "", ORIGIN) };
}

async function rows(email: string) {
  const { db } = await import("../src/db");
  const { user, account, session } = await import("../src/db/schema");
  const { eq } = await import("drizzle-orm");
  const users = await db.select().from(user).where(eq(user.email, email));
  const ids = users.map((u) => u.id);
  const accounts = ids.length ? await db.select().from(account).where(eq(account.userId, ids[0])) : [];
  const sessions = ids.length ? await db.select().from(session).where(eq(session.userId, ids[0])) : [];
  return { users, accounts, sessions };
}

test("sign-in/social sends the browser to Google with this app's client id and callback", async () => {
  profile = { sub: "g-1", email: "new@example.com", email_verified: true, name: "Ada Google" };
  const { google } = await googleFlow();
  expect(google.origin + google.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
  expect(google.searchParams.get("client_id")).toBe("test-client-id.apps.googleusercontent.com");
  expect(google.searchParams.get("redirect_uri")).toBe(`${ORIGIN}/api/auth/callback/google`);
});

test("a new Google account gets a Babel account and lands on /library signed in", async () => {
  profile = { sub: "g-2", email: "new@example.com", email_verified: true, name: "Ada Google" };
  const { callback, location } = await googleFlow();
  expect(callback.status).toBe(302);
  expect(location.pathname).toBe("/library");
  const me = await getSessionUser(cookiesOf(callback));
  expect(me?.user.email).toBe("new@example.com");
  expect(me?.user.name).toBe("Ada Google");
  const { users, accounts } = await rows("new@example.com");
  expect(users).toHaveLength(1);
  expect(accounts.map((a) => [a.providerId, a.accountId])).toEqual([["google", "g-2"]]);
});

test("signing in again with the same Google account reuses the Babel account", async () => {
  profile = { sub: "g-3", email: "again@example.com", email_verified: true, name: "Ada Google" };
  await googleFlow();
  const { callback, location } = await googleFlow();
  expect(location.pathname).toBe("/library");
  expect((await getSessionUser(cookiesOf(callback)))?.user.email).toBe("again@example.com");
  const { users, accounts } = await rows("again@example.com");
  expect(users).toHaveLength(1);
  expect(accounts).toHaveLength(1);
});

test("an existing email + password account is never linked: back to /sign-in, no session, nothing changed", async () => {
  await signUp("taken@example.com", "correct-horse", "Password Owner");
  const before = await rows("taken@example.com");
  // Even with a verified Google email and a verified local user, implicit linking stays off.
  const { db } = await import("../src/db");
  const { user } = await import("../src/db/schema");
  const { eq } = await import("drizzle-orm");
  await db.update(user).set({ emailVerified: true }).where(eq(user.email, "taken@example.com"));
  profile = { sub: "g-4", email: "taken@example.com", email_verified: true, name: "Google Person" };
  const { callback, location } = await googleFlow();
  expect(callback.status).toBe(302);
  expect(location.pathname).toBe("/sign-in");
  expect(location.searchParams.get("error")).toBe("account_not_linked");
  expect(cookiesOf(callback)).not.toContain("session_token=");
  const after = await rows("taken@example.com");
  expect(after.users).toHaveLength(1);
  expect(after.users[0].name).toBe("Password Owner");
  expect(after.accounts.map((a) => a.providerId)).toEqual(["credential"]);
  expect(after.sessions.map((s) => s.id)).toEqual(before.sessions.map((s) => s.id));
  // The password still works.
  const login = await authFetch("/sign-in/email", { body: { email: "taken@example.com", password: "correct-horse" } });
  expect(login.status).toBe(200);
});

test("a mixed-case or unverified Google email never links to a password account", async () => {
  await signUp("case@example.com", "correct-horse", "Owner");
  // Verified locally: otherwise Better Auth refuses anyway (requireLocalEmailVerified) and the flag is not what is tested.
  const { db } = await import("../src/db");
  const { user } = await import("../src/db/schema");
  const { eq } = await import("drizzle-orm");
  await db.update(user).set({ emailVerified: true }).where(eq(user.email, "case@example.com"));
  for (const [email, verified] of [["Case@Example.COM", true], ["case@example.com", false]] as const) {
    profile = { sub: `g-case-${verified}`, email, email_verified: verified, name: "G" };
    const { callback, location } = await googleFlow();
    expect(location.pathname).toBe("/sign-in");
    expect(location.searchParams.get("error")).toBe("account_not_linked");
    expect(cookiesOf(callback)).not.toContain("session_token=");
    expect((await rows("case@example.com")).accounts.map((a) => a.providerId)).toEqual(["credential"]);
  }
});

test("the callback refuses a missing state cookie and a forged state, writing nothing", async () => {
  profile = { sub: "g-csrf", email: "csrf@example.com", email_verified: true, name: "C" };
  const start = await authFetch("/sign-in/social", { body: { provider: "google", callbackURL: "/library", errorCallbackURL: "/sign-in" } });
  const state = new URL(((await start.json()) as { url: string }).url).searchParams.get("state")!;
  const noCookie = await authFetch(`/callback/google?code=c&state=${state}`);
  const forged = await authFetch(`/callback/google?code=c&state=forged`, { cookie: cookiesOf(start) });
  for (const res of [noCookie, forged]) {
    expect(res.headers.get("location")).toContain("state_mismatch");
    expect(cookiesOf(res)).not.toContain("session_token=");
  }
  expect((await rows("csrf@example.com")).users).toHaveLength(0);
});
