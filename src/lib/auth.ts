import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";

if (!process.env.BETTER_AUTH_SECRET) {
  throw new Error(
    "BETTER_AUTH_SECRET is not set. Generate one with `openssl rand -base64 32` and add it to .env.local.",
  );
}

// The base URL decides the cookie's Secure flag and the Origin the forms send: never derive it from the Host header.
const baseURL = process.env.BETTER_AUTH_URL;
if (!baseURL) {
  throw new Error("BETTER_AUTH_URL is not set. Use the public URL of the app (http://localhost:3000 in development).");
}
const { protocol, hostname } = new URL(baseURL);
const isLocalHost = hostname === "localhost" || hostname === "127.0.0.1";
if (process.env.NODE_ENV === "production" && protocol !== "https:" && !isLocalHost) {
  throw new Error(`BETTER_AUTH_URL must be https in production (got ${baseURL}); otherwise the session cookie is not Secure.`);
}

/**
 * Header the client IP is read from, for the rate limit and the session record. Behind Traefik (Dokploy)
 * this is x-real-ip, which the proxy sets itself and overwrites if a client sends it; x-forwarded-for is
 * client-extendable. The public /api/auth route and the forms (callAuth) both use this one name.
 */
export const CLIENT_IP_HEADER = "x-real-ip";

export const auth = betterAuth({
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL,
  advanced: { ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] } },
  rateLimit: { storage: "database" }, // survives restarts and is shared by instances; table in auth-schema.ts
  database: drizzleAdapter(db, { provider: "pg" }),
  emailAndPassword: { enabled: true },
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
