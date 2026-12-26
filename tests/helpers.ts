// Test-only environment. Always the test database, never the dev one.
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5434/babel_test";
if (!new URL(TEST_DATABASE_URL).pathname.endsWith("_test")) {
  throw new Error(`Refusing to run tests against a non-test database: ${TEST_DATABASE_URL}`);
}
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.BETTER_AUTH_SECRET = "test-secret-only-for-bun-test-0123456789";
process.env.BETTER_AUTH_URL = "http://localhost:3000";
process.env.GOOGLE_CLIENT_ID = "test-client-id.apps.googleusercontent.com";
process.env.GOOGLE_CLIENT_SECRET = "test-google-secret";

export const ORIGIN = "http://localhost:3000";

export async function resetDb() {
  const { db } = await import("../src/db");
  const { sql } = await import("drizzle-orm");
  await db.execute(sql`TRUNCATE "user", "rate_limit" CASCADE`);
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

/** Start `next start` (needs `bun run build`) like production: bun test sets NODE_ENV=test, which turns off rate limiting and origin checks. */
export async function startApp(port: number, env: Record<string, string> = {}, preload?: string, stderrFile?: string) {
  const proc = Bun.spawn(["bun", "--bun", "next", "start", "-p", String(port), "-H", "127.0.0.1"], {
    env: { ...process.env, NODE_ENV: "production", ...(preload ? { BUN_OPTIONS: `--preload ${preload}` } : {}), ...env }, // `next start` re-spawns bun, so only BUN_OPTIONS reaches the server process
    stdout: "ignore",
    stderr: stderrFile ? Bun.file(stderrFile) : "inherit", // a file lets a test read what the server logged
  });
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(`http://127.0.0.1:${port}/`);
      return proc;
    } catch {
      await Bun.sleep(500);
    }
  }
  proc.kill();
  throw new Error("next start did not come up (did you run `bun run build`?)");
}

export async function stopApp(proc: ReturnType<typeof Bun.spawn> | undefined) {
  proc?.kill();
  await proc?.exited; // the port must be free before the next server starts
}

/** Sign up a user and return its session cookie and id. */
export async function signUpUser(email: string) {
  const res = await signUp(email);
  const cookie = cookiesOf(res);
  const session = (await (await authFetch("/get-session", { cookie })).json()) as { user: { id: string } };
  return { cookie, id: session.user.id };
}
