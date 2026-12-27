import { expect, test } from "bun:test";
import { readFile } from "node:fs/promises";

// Delivery files: the container's start check (scripts/migrate.ts), the Dockerfile and what docs/deploy.md promises.
const DB = process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@127.0.0.1:5434/babel_test";
const text = (path: string) => readFile(path, "utf8");
const ENV_LOCAL = [".env", ".local"].join(""); // the dev-only advice the production message must not give

/** Runs the container's start step the way the CMD does, with only the env given (no env files). */
async function startStep(env: Record<string, string>) {
  const proc = Bun.spawn(["bun", "--no-env-file", "scripts/migrate.ts"], {
    env: { PATH: process.env.PATH!, NODE_ENV: "production", ...env },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [exitCode, stdout, stderr] = await Promise.all([proc.exited, new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
  return { exitCode, out: stdout + stderr };
}
const good = {
  DATABASE_URL: DB,
  BETTER_AUTH_SECRET: "test-secret-only-for-bun-test-0123456789",
  BETTER_AUTH_URL: "https://babel.example.com",
  GOOGLE_CLIENT_ID: "test-client-id.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "test-google-secret",
};

test("start step: a missing GOOGLE_CLIENT_SECRET stops it with the variable named and no dev-file advice", async () => {
  const r = await startStep({ ...good, GOOGLE_CLIENT_SECRET: "" });
  expect(r.exitCode).not.toBe(0);
  expect(r.out).toContain("GOOGLE_CLIENT_SECRET is not set");
  expect(r.out).not.toContain(ENV_LOCAL);
  expect(r.out).not.toContain("Migrations applied");
});

test("start step: a missing BETTER_AUTH_SECRET stops it with the variable named and no dev-file advice", async () => {
  const r = await startStep({ ...good, BETTER_AUTH_SECRET: "" });
  expect(r.exitCode).not.toBe(0);
  expect(r.out).toContain("BETTER_AUTH_SECRET is not set");
  expect(r.out).not.toContain(ENV_LOCAL);
  expect(r.out).not.toContain("Migrations applied");
});

test("start step: a missing BETTER_AUTH_URL or an http one in production stops it", async () => {
  const unset = await startStep({ ...good, BETTER_AUTH_URL: "" });
  expect(unset.exitCode).not.toBe(0);
  expect(unset.out).toContain("BETTER_AUTH_URL is not set");
  const http = await startStep({ ...good, BETTER_AUTH_URL: "http://babel.example.com" });
  expect(http.exitCode).not.toBe(0);
  expect(http.out).toContain("BETTER_AUTH_URL must be https");
  expect(http.out).not.toContain("Migrations applied");
});

test("start step: a missing DATABASE_URL stops it", async () => {
  const r = await startStep({ ...good, DATABASE_URL: "" });
  expect(r.exitCode).not.toBe(0);
  expect(r.out).toContain("DATABASE_URL is not set");
});

test("start step: valid config migrates and exits 0 (a second run is a no-op)", async () => {
  for (let i = 0; i < 2; i++) {
    const r = await startStep(good);
    expect(r.exitCode).toBe(0);
    expect(r.out).toContain("Migrations applied.");
  }
});

test("start step: a failed migration prints the cause, never the password", async () => {
  const url = new URL(DB);
  const wrongPassword = await startStep({ ...good, DATABASE_URL: `postgres://postgres:s3cr3tPw@${url.host}${url.pathname}` });
  expect(wrongPassword.exitCode).not.toBe(0);
  expect(wrongPassword.out).toContain("28P01");
  const refused = await startStep({ ...good, DATABASE_URL: "postgres://postgres:s3cr3tPw@127.0.0.1:1/babel" });
  expect(refused.exitCode).not.toBe(0);
  expect(refused.out).toContain("ECONNREFUSED");
  for (const r of [wrongPassword, refused]) {
    expect(r.out).not.toContain("s3cr3tPw");
    expect(r.out).not.toContain("postgres://");
  }
});

test("Dockerfile: the final stage has no build placeholders, runs as bun and migrates before starting", async () => {
  const docker = await text("Dockerfile");
  const runner = docker.slice(docker.indexOf("AS runner"));
  expect(runner).not.toMatch(/build-only|build\.invalid|build:build@/);
  expect(runner).not.toMatch(/\bARG\b/);
  expect(runner).toContain("USER bun");
  expect(runner).toContain("COVERS_DIR=/data/covers");
  expect(runner).toContain("db:migrate:prod && exec bun --bun next start");
});

test(".dockerignore keeps env files, logs and dev folders out of the context at any depth", async () => {
  const lines = (await text(".dockerignore")).split("\n");
  for (const l of ["**/.env*", "**/node_modules", "**/.next", "**/*.log", ".git", "data", "tests", "docs"]) expect(lines).toContain(l);
});

test("docs/deploy.md: the Traefik example parses and really buffers the auth routes at 64 KB", async () => {
  const doc = await text("docs/deploy.md");
  const yaml = doc.match(/```yaml\n([\s\S]*?)```/)?.[1];
  expect(yaml).toBeDefined();
  type Cfg = { http: { middlewares: Record<string, { buffering: { maxRequestBodyBytes: number } }>; routers: Record<string, { rule: string; middlewares: string[] }> } };
  const cfg = Bun.YAML.parse(yaml!) as Cfg;
  const [name, mw] = Object.entries(cfg.http.middlewares)[0];
  expect(mw.buffering.maxRequestBodyBytes).toBe(65536);
  const router = Object.values(cfg.http.routers)[0];
  expect(router.middlewares).toContain(name);
  expect(router.rule).toContain("/sign-in");
  expect(router.rule).toContain("/sign-up");
});

test("docs quote only log lines, cookie names and keys that exist", async () => {
  const deploy = await text("docs/deploy.md");
  const arch = await text("docs/architecture.md");
  const app = await text("src/app/(auth)/actions.ts");
  const betterAuth = await text("node_modules/better-auth/dist/api/rate-limiter/index.mjs");
  for (const doc of [deploy, arch]) {
    expect(doc).not.toContain("No x-real-ip header...");
    expect(doc).toContain("No x-real-ip header on a sign-in/sign-up request");
    expect(doc).toContain("Rate limiting could not determine a client IP");
    expect(doc).toContain("no-trusted-ip|");
  }
  expect(app).toContain("No ${CLIENT_IP_HEADER} header on a sign-in/sign-up request");
  expect(betterAuth).toContain("Rate limiting could not determine a client IP");
  expect(betterAuth).toContain('NO_TRUSTED_IP_KEY = "no-trusted-ip"');
  expect(deploy).toContain("__Secure-better-auth.session_token");
  expect(deploy).not.toMatch(/(?<!__Secure-)better-auth\.session_token/);
});

test("docs/deploy.md does not promise that Dokploy keeps the old version without the health check setup", async () => {
  const doc = await text("docs/deploy.md");
  expect(doc).not.toContain("Dokploy conserva la versión anterior en marcha.");
  expect(doc).not.toContain("conserva las imágenes");
  expect(doc).toContain("start-first");
  expect(doc).toContain("Rollback Settings");
});

test("a malformed BETTER_AUTH_URL names the variable instead of a bare 'Invalid URL'", async () => {
  const { readAuthConfig } = await import("../src/lib/auth-config");
  expect(() => readAuthConfig({ BETTER_AUTH_SECRET: "x", BETTER_AUTH_URL: "babel.example.com", NODE_ENV: "production" })).toThrow(/BETTER_AUTH_URL is not a valid URL/);
});

test("the healthcheck grace period covers migrations, and the guide's Swarm copy matches the Dockerfile", async () => {
  const df = await Bun.file("Dockerfile").text();
  const seconds = Number(df.match(/--start-period=(\d+)s/)?.[1]);
  expect(seconds).toBeGreaterThanOrEqual(300);
  const md = await Bun.file("docs/deploy.md").text();
  expect(md).toContain(`"StartPeriod":${seconds * 1_000_000_000}`);
});

test("Dockerfile: the final stage ships public/ (the PWA icons)", async () => {
  const runner = (await text("Dockerfile")).slice((await text("Dockerfile")).indexOf("AS runner"));
  expect(runner).toMatch(/COPY --from=build --chown=bun:bun \/app\/public \.\/public/);
});
