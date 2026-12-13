// Test-only environment. Always the test database, never the dev one.
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5433/babel_test";
if (!new URL(TEST_DATABASE_URL).pathname.endsWith("_test")) {
  throw new Error(`Refusing to run tests against a non-test database: ${TEST_DATABASE_URL}`);
}
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.BETTER_AUTH_SECRET = "test-secret-only-for-bun-test-0123456789";
process.env.BETTER_AUTH_URL = "http://localhost:3000";

export const ORIGIN = "http://localhost:3000";

export async function resetDb() {
  const { db } = await import("../src/db");
  const { sql } = await import("drizzle-orm");
  await db.execute(sql`TRUNCATE "user" CASCADE`);
  return db;
}

/** Call Better Auth's public HTTP handler like a browser would. */
export async function authFetch(path: string, init: { body?: unknown; cookie?: string; method?: string } = {}) {
  const { auth } = await import("../src/lib/auth");
  const res = await auth.handler(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: init.method ?? (init.body ? "POST" : "GET"),
      headers: {
        "content-type": "application/json",
        origin: ORIGIN,
        ...(init.cookie ? { cookie: init.cookie } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    }),
  );
  return res;
}

/** The `name=value` pairs of the cookies a response sets (empty when none). */
export function cookiesOf(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .filter((c) => !c.endsWith("="))
    .join("; ");
}

export function hasSessionCookie(res: Response) {
  return cookiesOf(res).includes("session_token=");
}

export async function signUp(email: string, password = "correct-horse", name = "Ada Lovelace") {
  return authFetch("/sign-up/email", { body: { name, email, password } });
}

export async function getSessionUser(cookie: string) {
  const res = await authFetch("/get-session", { cookie });
  return (await res.json()) as { user: { email: string; name: string } } | null;
}
