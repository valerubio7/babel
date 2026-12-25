import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { readAuthConfig } from "./auth-config";

const { secret, baseURL, clientIpHeader, google } = readAuthConfig();

/**
 * Header the client IP is read from, for the rate limit and the session record: `x-real-ip` (Traefik in front, the
 * default) or `cf-connecting-ip` (Cloudflare Tunnel), chosen by CLIENT_IP_HEADER and validated in readAuthConfig.
 * Both are set by the proxy, which overwrites a client-sent copy; x-forwarded-for is client-extendable.
 * The public /api/auth route and the forms (callAuth) both use this one name.
 */
export const CLIENT_IP_HEADER = clientIpHeader;

export const auth = betterAuth({
  secret,
  baseURL,
  advanced: { ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] } },
  rateLimit: { storage: "database" }, // survives restarts and is shared by instances; table in auth-schema.ts
  database: drizzleAdapter(db, { provider: "pg" }),
  emailAndPassword: { enabled: true },
  socialProviders: { google },
  // Sign-up does not verify emails, so a Google sign-in must never join an existing account by email (pre-account takeover).
  account: { accountLinking: { disableImplicitLinking: true } },
  plugins: [nextCookies()], // must stay the last plugin
});

/** Loggable summary of a failed auth call. Never the message: database errors carry query params (session tokens). */
export const errorSummary = (error: unknown) =>
  (error as { cause?: { code?: string } } | undefined)?.cause?.code ?? (error instanceof Error ? error.name : "unknown");

/** Current session from the request cookies, or null. Cached per request. */
export const getSession = cache(async () => {
  const requestHeaders = await headers(); // outside the try: Next signals dynamic rendering by rejecting here
  try {
    return await auth.api.getSession({ headers: requestHeaders });
  } catch (error) {
    // Database down: treat as signed out so public pages render; (app) pages then redirect to /sign-in.
    console.error("Session lookup failed:", errorSummary(error));
    return null;
  }
});

/** Session of the signed-in user; redirects to /sign-in otherwise. Call it wherever data is read. */
export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  return session;
}
