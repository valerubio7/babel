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

  // One header only, never a list: the app reads the IP from a header its own proxy sets and overwrites.
  const clientIpHeader = (env.CLIENT_IP_HEADER?.trim() || "x-real-ip").toLowerCase();
  if (clientIpHeader !== "x-real-ip" && clientIpHeader !== "cf-connecting-ip") {
    throw new Error(
      `CLIENT_IP_HEADER must be exactly \`x-real-ip\` (Traefik directly in front, the default) or \`cf-connecting-ip\` (Cloudflare Tunnel); got ${env.CLIENT_IP_HEADER}. ` +
        "Other headers such as x-forwarded-for can be extended by the client, which would let anyone choose the IP the rate limit counts.",
    );
  }
  // Google sign-in (OAuth client from Google Cloud, see docs/deploy.md): both values or the app does not start.
  const google = { clientId: env.GOOGLE_CLIENT_ID?.trim(), clientSecret: env.GOOGLE_CLIENT_SECRET?.trim() };
  for (const [name, value] of [["GOOGLE_CLIENT_ID", google.clientId], ["GOOGLE_CLIENT_SECRET", google.clientSecret]]) {
    if (!value) {
      const where = env.NODE_ENV === "production" ? "as an environment variable of the app" : "in .env.local";
      throw new Error(`${name} is not set. Create an OAuth client in Google Cloud (see docs/deploy.md) and set it ${where}.`);
    }
  }

  return { secret, baseURL, clientIpHeader, google } as {
    secret: string;
    baseURL: string;
    clientIpHeader: "x-real-ip" | "cf-connecting-ip";
    google: { clientId: string; clientSecret: string };
  };
}
