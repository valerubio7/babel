import { expect, test } from "bun:test";

// src/lib/auth.ts validates its env when imported, so each case imports it in a fresh process.
async function loadAuth(env: Record<string, string>) {
  const proc = Bun.spawn(["bun", "--bun", "--no-env-file", "-e", 'await import("./src/lib/auth")'], {
    env: {
      PATH: process.env.PATH!,
      DATABASE_URL: process.env.DATABASE_URL!,
      BETTER_AUTH_SECRET: "test-secret-only-for-bun-test-0123456789",
      GOOGLE_CLIENT_ID: "test-client-id.apps.googleusercontent.com",
      GOOGLE_CLIENT_SECRET: "test-google-secret",
      ...env,
    },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [exitCode, stderr] = await Promise.all([proc.exited, new Response(proc.stderr).text()]);
  return { exitCode, stderr };
}

import "./helpers"; // sets DATABASE_URL to the test database

test("BETTER_AUTH_URL unset fails at startup with a clear message, in any environment", async () => {
  for (const NODE_ENV of ["development", "production"]) {
    const r = await loadAuth({ NODE_ENV });
    expect(r.exitCode).not.toBe(0);
    expect(r.stderr).toContain("BETTER_AUTH_URL is not set");
  }
});

test("in production an http BETTER_AUTH_URL is rejected unless the host is localhost or 127.0.0.1", async () => {
  const bad = await loadAuth({ NODE_ENV: "production", BETTER_AUTH_URL: "http://babel.example.com" });
  expect(bad.exitCode).not.toBe(0);
  expect(bad.stderr).toContain("BETTER_AUTH_URL must be https");
  for (const url of ["https://babel.example.com", "http://127.0.0.1:3199", "http://localhost:3000"]) {
    const ok = await loadAuth({ NODE_ENV: "production", BETTER_AUTH_URL: url });
    expect(ok.exitCode).toBe(0);
  }
});

test("outside production an http BETTER_AUTH_URL is fine", async () => {
  const r = await loadAuth({ NODE_ENV: "development", BETTER_AUTH_URL: "http://babel.example.com" });
  expect(r.exitCode).toBe(0);
});

const base = {
  BETTER_AUTH_SECRET: "x",
  BETTER_AUTH_URL: "http://localhost:3000",
  GOOGLE_CLIENT_ID: "id.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "google-secret",
};

test("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are required, each named in its own startup error", async () => {
  const { readAuthConfig } = await import("../src/lib/auth-config");
  for (const name of ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"] as const) {
    for (const value of [undefined, "", "  "]) {
      expect(() => readAuthConfig({ ...base, [name]: value })).toThrow(`${name} is not set`);
    }
  }
  expect(readAuthConfig(base).google).toEqual({ clientId: "id.apps.googleusercontent.com", clientSecret: "google-secret" });
});

test("CLIENT_IP_HEADER defaults to x-real-ip when unset or empty", async () => {
  const { readAuthConfig } = await import("../src/lib/auth-config");
  expect(readAuthConfig(base).clientIpHeader).toBe("x-real-ip");
  expect(readAuthConfig({ ...base, CLIENT_IP_HEADER: "" }).clientIpHeader).toBe("x-real-ip");
});

test("CLIENT_IP_HEADER accepts cf-connecting-ip case-insensitively", async () => {
  const { readAuthConfig } = await import("../src/lib/auth-config");
  expect(readAuthConfig({ ...base, CLIENT_IP_HEADER: "CF-Connecting-IP" }).clientIpHeader).toBe("cf-connecting-ip");
});

test("any other CLIENT_IP_HEADER (or a list) is a startup error naming both allowed values", async () => {
  const { readAuthConfig } = await import("../src/lib/auth-config");
  for (const value of ["x-forwarded-for", "x-real-ip,cf-connecting-ip"]) {
    expect(() => readAuthConfig({ ...base, CLIENT_IP_HEADER: value })).toThrow(/CLIENT_IP_HEADER.*x-real-ip.*cf-connecting-ip/);
  }
});
