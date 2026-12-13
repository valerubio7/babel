import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";

// Early redirects with a real 307 (a layout redirect can only stream a client-side one).
// Not the only guard: the (app) layout and pages call requireSession() themselves.
export async function proxy(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  const inApp = request.nextUrl.pathname.startsWith("/library");
  if (inApp && !session) return NextResponse.redirect(new URL("/sign-in", request.url));
  if (!inApp && session) return NextResponse.redirect(new URL("/library", request.url));
  return NextResponse.next();
}

export const config = { matcher: ["/library/:path*", "/sign-in", "/sign-up"] };
