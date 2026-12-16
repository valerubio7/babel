"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, errorSummary } from "@/lib/auth";

export async function signOut() {
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch (error) {
    // Session already gone or database error: still expire the cookie so the browser ends signed out.
    console.error("Sign-out failed:", errorSummary(error));
    const { name, attributes } = (await auth.$context).authCookies.sessionToken;
    // Same attributes as when it was set: a __Secure- cookie is only replaced by a Secure Set-Cookie.
    (await cookies()).set(name, "", {
      path: attributes.path,
      domain: attributes.domain,
      secure: attributes.secure,
      httpOnly: attributes.httpOnly,
      sameSite: attributes.sameSite?.toLowerCase() as "lax" | "strict" | "none" | undefined,
      maxAge: 0,
    });
  }
  redirect("/sign-in");
}
