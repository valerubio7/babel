"use server";

import { parseSetCookieHeader, toCookieOptions } from "better-auth/cookies";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, CLIENT_IP_HEADER } from "@/lib/auth";

export type AuthFormState = { error?: string; name?: string; email?: string };

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Invalid email or password.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "An account with this email already exists. Sign in instead.",
  PASSWORD_TOO_SHORT: "Password must be at least 8 characters.",
  PASSWORD_TOO_LONG: "Password is too long.",
  VALIDATION_ERROR: "Enter a valid email address and a password.",
};
const THROTTLED = "Too many attempts. Try again in a moment.";
let warnedNoClientIp = false;

/**
 * Better Auth only rate-limits requests that go through `auth.handler` (auth.api.* skips it),
 * so the forms call the same HTTP endpoint in-process, forwarding the client IP (same header as the
 * public route, see CLIENT_IP_HEADER), and copy its Set-Cookie onto the response. Returns an error message, or the JSON body on success.
 */
async function callAuth(path: string, body: Record<string, string>): Promise<{ error: string } | { data: unknown }> {
  const h = await headers();
  const base = process.env.BETTER_AUTH_URL!; // validated in lib/auth.ts
  const clientIp = h.get(CLIENT_IP_HEADER);
  if (!clientIp && process.env.NODE_ENV === "production" && !warnedNoClientIp) {
    warnedNoClientIp = true;
    console.error(
      `No ${CLIENT_IP_HEADER} header on a sign-in/sign-up request: the rate limit falls back to one shared counter. ` +
        "Run the app behind the reverse proxy that sets it (see docs/architecture.md, deploy checks).",
    );
  }
  const res = await auth.handler(
    new Request(`${base}/api/auth${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        // Server-built request: the browser-facing CSRF protection is Next's Server Action origin check.
        origin: new URL(base).origin,
        "user-agent": h.get("user-agent") ?? "",
        ...(clientIp ? { [CLIENT_IP_HEADER]: clientIp } : {}),
      },
      body: JSON.stringify(body),
    }),
  );
  if (res.ok) {
    const jar = await cookies();
    for (const [name, attr] of parseSetCookieHeader(res.headers.get("set-cookie") ?? "")) {
      jar.set(name, attr.value, toCookieOptions(attr));
    }
    return { data: await res.json().catch(() => null) };
  }
  if (res.status === 429) {
    // A burst of these on the shared counter means the proxy is not setting the header: every user is being throttled together.
    console.warn(
      `Sign-in or sign-up throttled (429) on ${clientIp ? "one client IP" : `the shared counter: no ${CLIENT_IP_HEADER} header`}.`,
    );
    return { error: THROTTLED };
  }
  const { code } = (await res.json().catch(() => ({}))) as { code?: string };
  return { error: MESSAGES[code ?? ""] ?? "Something went wrong. Try again." };
}

const field = (data: FormData, key: string) => String(data.get(key) ?? "");

export async function signIn(_prev: AuthFormState, data: FormData): Promise<AuthFormState> {
  const state = { email: field(data, "email") };
  const result = await callAuth("/sign-in/email", { email: state.email, password: field(data, "password") });
  if ("error" in result) return { ...state, error: result.error };
  redirect("/library");
}

export async function signUp(_prev: AuthFormState, data: FormData): Promise<AuthFormState> {
  const state = { name: field(data, "name"), email: field(data, "email") };
  if (!state.name.trim()) return { ...state, error: "Enter your name." };
  const result = await callAuth("/sign-up/email", {
    name: state.name.trim(),
    email: state.email,
    password: field(data, "password"),
  });
  if ("error" in result) return { ...state, error: result.error };
  redirect("/library");
}

/** Starts Google's OAuth flow: Better Auth stores the state (cookie copied by callAuth) and returns Google's URL. */
export async function signInWithGoogle(): Promise<AuthFormState> {
  const result = await callAuth("/sign-in/social", { provider: "google", callbackURL: "/library", errorCallbackURL: "/sign-in" });
  if ("error" in result) return { error: result.error };
  const url = (result.data as { url?: string } | null)?.url;
  if (!url) return { error: "Something went wrong. Try again." };
  redirect(url);
}
