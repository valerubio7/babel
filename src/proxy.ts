import { NextResponse, type NextRequest } from "next/server";
import { auth, errorSummary } from "@/lib/auth";
import { overLimit, SEARCH_LIMIT, SEARCH_LIMITED_HEADER } from "@/lib/rate-limit";

// Early redirects with a real 307 (a layout redirect can only stream a client-side one).
// Not the only guard: the (app) layout and pages call requireSession() themselves.
const MAX_AUTH_BODY = 64 * 1024; // a sign-in/sign-up form is a few hundred bytes
const AUTH_PATHS = new Set(["/sign-in", "/sign-up"]);

export async function proxy(request: NextRequest) {
  // The Server Action body limit (6 MB, for cover uploads) is global, and these two actions are public. Refuse a declared length over
  // 64 KB, or none (chunked), before any session lookup. Next has already buffered the body for the proxy, up to
  // experimental.proxyClientMaxBodySize (6 MB, see next.config.ts): this 413 does not save that read. Traefik does (docs/architecture.md).
  if (request.method === "POST" && AUTH_PATHS.has(request.nextUrl.pathname)) {
    const length = request.headers.get("content-length");
    if (length === null || !(Number(length) <= MAX_AUTH_BODY)) return new NextResponse("Payload Too Large", { status: 413 });
  }
  // Database down: treat as signed out, so /sign-in and /sign-up render and /library goes to /sign-in.
  const session = await auth.api.getSession({ headers: request.headers }).catch((error) => {
    console.error("Session lookup failed:", errorSummary(error));
    return null;
  });
  const inApp = request.nextUrl.pathname.startsWith("/library");
  if (inApp && !session) return NextResponse.redirect(new URL("/sign-in", request.url));
  if (!inApp && session) return NextResponse.redirect(new URL("/library", request.url));
  // Search limit, counted here because the proxy runs once per request and the page renders twice. The page reads the verdict from a header.
  const forward = new Headers(request.headers);
  forward.delete(SEARCH_LIMITED_HEADER); // never trust a client-sent copy
  const { pathname, searchParams } = request.nextUrl;
  if (session && request.method === "GET" && pathname === "/library/new" && searchParams.get("manual") !== "1" && searchParams.get("q")?.trim()) {
    const limited = await overLimit(SEARCH_LIMIT, session.user.id).catch((error) => {
      console.error("Search limit failed:", errorSummary(error));
      return false; // the database is already needed for the session: don't turn a limiter hiccup into an outage
    });
    if (limited) forward.set(SEARCH_LIMITED_HEADER, "1");
  }
  return NextResponse.next({ request: { headers: forward } });
}

export const config = { matcher: ["/library/:path*", "/sign-in", "/sign-up"] };
