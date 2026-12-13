import { NextResponse, type NextRequest } from "next/server";
import { auth, errorSummary } from "@/lib/auth";

// Early redirects with a real 307 (a layout redirect can only stream a client-side one).
// Not the only guard: the (app) layout and pages call requireSession() themselves.
export async function proxy(request: NextRequest) {
  // Database down: treat as signed out, so /sign-in and /sign-up render and /library goes to /sign-in.
  const session = await auth.api.getSession({ headers: request.headers }).catch((error) => {
    console.error("Session lookup failed:", errorSummary(error));
    return null;
  });
  const inApp = request.nextUrl.pathname.startsWith("/library");
  if (inApp && !session) return NextResponse.redirect(new URL("/sign-in", request.url));
  if (!inApp && session) return NextResponse.redirect(new URL("/library", request.url));
  return NextResponse.next();
}

export const config = { matcher: ["/library/:path*", "/sign-in", "/sign-up"] };
