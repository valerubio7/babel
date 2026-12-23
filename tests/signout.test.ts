import { afterEach, expect, mock, spyOn, test } from "bun:test";
import { NextRequest } from "next/server";
import "./helpers"; // test env

// The proxy answers first when the session is gone, so these failure paths are exercised directly.
const deleted: string[] = [];
const set: { name: string; value: string; options: Record<string, unknown> }[] = [];
const jar = {
  delete: (name: string) => deleted.push(name),
  set: (name: string, value: string, options: Record<string, unknown>) => set.push({ name, value, options }),
};
let redirectedTo = "";
mock.module("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => jar }));
mock.module("next/navigation", () => ({
  redirect: (to: string) => {
    redirectedTo = to;
    throw new Error("NEXT_REDIRECT");
  },
}));

// Drizzle puts the query params in the error message: for a session lookup that is the raw token.
const TOKEN = "tok_secret_0123456789abcdefghij";
const dbError = () => new Error(`Failed query: select ... where token = $1\nparams: ${TOKEN}`);
const logged = (spy: ReturnType<typeof spyOn>) => JSON.stringify(spy.mock.calls, (_k, v) => (v instanceof Error ? v.message : v));

afterEach(() => mock.restore());

test("signOut still expires the session cookie with its own attributes and redirects to /sign-in", async () => {
  const { signOut } = await import("../src/app/(app)/library/actions");
  const { auth } = await import("../src/lib/auth");
  const { authCookies } = await auth.$context;
  spyOn(auth.api, "signOut").mockRejectedValue(dbError());
  const errors = spyOn(console, "error").mockImplementation(() => {});
  await expect(signOut()).rejects.toThrow("NEXT_REDIRECT");
  expect(redirectedTo).toBe("/sign-in");
  // A __Secure- cookie is only replaced by a Set-Cookie that is also Secure, so reuse Better Auth's attributes.
  const expired = set.find((c) => c.name === authCookies.sessionToken.name);
  expect(expired?.value).toBe("");
  expect(expired?.options).toMatchObject({
    maxAge: 0,
    path: authCookies.sessionToken.attributes.path,
    secure: authCookies.sessionToken.attributes.secure,
    httpOnly: true,
  });
  expect(logged(errors)).not.toContain(TOKEN);
});

test("a failed session lookup in getSession is logged without the query params", async () => {
  const { auth, getSession } = await import("../src/lib/auth");
  spyOn(auth.api, "getSession").mockRejectedValue(dbError());
  const errors = spyOn(console, "error").mockImplementation(() => {});
  expect(await getSession()).toBeNull();
  expect(errors).toHaveBeenCalled();
  expect(logged(errors)).not.toContain(TOKEN);
});

test("a failed session lookup in the proxy is logged without the query params", async () => {
  const { auth } = await import("../src/lib/auth");
  const { proxy } = await import("../src/proxy");
  spyOn(auth.api, "getSession").mockRejectedValue(dbError());
  const errors = spyOn(console, "error").mockImplementation(() => {});
  const res = await proxy(new NextRequest("http://127.0.0.1:3199/library"));
  expect(new URL(res.headers.get("location") ?? "").pathname).toBe("/sign-in");
  expect(errors).toHaveBeenCalled();
  expect(logged(errors)).not.toContain(TOKEN);
});
