/**
 * Validates the Better Auth environment. Pure (takes the env as an argument) so src/lib/auth.ts and the container's
 * start command (scripts/migrate.ts) share one set of rules: a bad config stops the container before `next start`.
 */
export function readAuthConfig(env: Record<string, string | undefined> = process.env) {
  const secret = env.BETTER_AUTH_SECRET;
  if (!secret) {
    const where = env.NODE_ENV === "production" ? "as an environment variable of the app" : "in .env.local";
    throw new Error(`BETTER_AUTH_SECRET is not set. Generate one with \`openssl rand -base64 32\` and set it ${where}.`);
  }

  // The base URL decides the cookie's Secure flag and the Origin the forms send: never derive it from the Host header.
  const baseURL = env.BETTER_AUTH_URL;
  if (!baseURL) {
    throw new Error("BETTER_AUTH_URL is not set. Use the public URL of the app (https://<your domain> in production, http://localhost:3000 in development).");
  }
  let url: URL;
  try {
    url = new URL(baseURL);
  } catch {
    throw new Error(`BETTER_AUTH_URL is not a valid URL (got ${baseURL}); include the scheme, e.g. https://<your domain>.`);
  }
  const { protocol, hostname } = url;
  const isLocalHost = hostname === "localhost" || hostname === "127.0.0.1";
  if (env.NODE_ENV === "production" && protocol !== "https:" && !isLocalHost) {
    throw new Error(`BETTER_AUTH_URL must be https in production (got ${baseURL}); otherwise the session cookie is not Secure.`);
  }
  return { secret, baseURL };
}
