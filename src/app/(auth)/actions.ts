"use server";

import { parseSetCookieHeader, toCookieOptions } from "better-auth/cookies";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export type AuthFormState = { error?: string; name?: string; email?: string };

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Invalid email or password.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "An account with this email already exists. Sign in instead.",
  PASSWORD_TOO_SHORT: "Password must be at least 8 characters.",
  PASSWORD_TOO_LONG: "Password is too long.",
  VALIDATION_ERROR: "Enter a valid email address and a password.",
};
const THROTTLED = "Too many attempts. Try again in a moment.";

/**
 * Better Auth only rate-limits requests that go through `auth.handler` (auth.api.* skips it),
 * so the forms call the same HTTP endpoint in-process, forwarding the client IP, and copy its
 * Set-Cookie onto the response. Returns an error message, or null on success.
 */
async function callAuth(path: string, body: Record<string, string>): Promise<string | null> {
  const h = await headers();
  const base = process.env.BETTER_AUTH_URL ?? `http://${h.get("host")}`;
  const forwarded = h.get("x-forwarded-for");
  const res = await auth.handler(
    new Request(`${base}/api/auth${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        // Server-built request: the browser-facing CSRF protection is Next's Server Action origin check.
        origin: new URL(base).origin,
        "user-agent": h.get("user-agent") ?? "",
        ...(forwarded ? { "x-forwarded-for": forwarded } : {}),
      },
      body: JSON.stringify(body),
    }),
  );
  if (res.ok) {
    const jar = await cookies();
    for (const [name, attr] of parseSetCookieHeader(res.headers.get("set-cookie") ?? "")) {
      jar.set(name, attr.value, toCookieOptions(attr));
    }
    return null;
  }
  if (res.status === 429) return THROTTLED;
  const { code } = (await res.json().catch(() => ({}))) as { code?: string };
  return MESSAGES[code ?? ""] ?? "Something went wrong. Try again.";
}

const field = (data: FormData, key: string) => String(data.get(key) ?? "");

export async function signIn(_prev: AuthFormState, data: FormData): Promise<AuthFormState> {
  const state = { email: field(data, "email") };
  const error = await callAuth("/sign-in/email", { email: state.email, password: field(data, "password") });
  if (error) return { ...state, error };
  redirect("/library");
}

export async function signUp(_prev: AuthFormState, data: FormData): Promise<AuthFormState> {
  const state = { name: field(data, "name"), email: field(data, "email") };
  if (!state.name.trim()) return { ...state, error: "Enter your name." };
  const error = await callAuth("/sign-up/email", {
    name: state.name.trim(),
    email: state.email,
    password: field(data, "password"),
  });
  if (error) return { ...state, error };
  redirect("/library");
}
