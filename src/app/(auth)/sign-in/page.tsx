import Link from "next/link";
import { Seal } from "@/components/brand/Seal";
import { Wordmark } from "@/components/brand/Wordmark";
import { signIn } from "../actions";
import { AuthForm } from "../auth-form";
import { GoogleButton } from "../google-button";
import { OrDivider } from "../or-divider";

export const instant = false; // per-request search params (?error= from Google)

/** Message for `?error=<code>` after Google sends the user back (the code itself is never shown). */
function googleError(code: string | string[] | undefined) {
  if (!code) return undefined;
  return code === "account_not_linked"
    ? "This email already has a Babel account. Sign in with your password."
    : "Google sign-in did not finish. Try again.";
}

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const { error } = await searchParams;
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Brand plate: a header band on mobile, a full column from lg. Decorative except the quote. */}
      <aside className="relative flex h-55 flex-col items-center justify-center gap-s3 bg-accent px-s5 text-center text-on-accent before:pointer-events-none before:absolute before:inset-s4 before:border before:border-on-accent/50 lg:h-auto lg:gap-0 lg:px-s8 lg:py-s8 lg:before:inset-7 lg:after:pointer-events-none lg:after:absolute lg:after:inset-9 lg:after:border lg:after:border-on-accent/25">
        <Seal size={72} className="size-18 lg:mb-s7 lg:size-33" />
        <div aria-hidden="true" className="lg:hidden">
          <Wordmark width={196} tone="oxblood" />
        </div>
        <figure className="relative hidden lg:block">
          <blockquote lang="es" className="mx-auto max-w-[17em] font-serif text-section/[1.36] italic">
            “El universo (que otros llaman la Biblioteca) se compone de un número indefinido, y tal vez infinito, de galerías
            hexagonales.”
          </blockquote>
          <figcaption className="mt-s5 font-sans text-label font-semibold uppercase tracking-[0.18em] text-on-accent/90">
            Jorge Luis Borges · La biblioteca de Babel
          </figcaption>
        </figure>
        <p className="absolute bottom-s8 hidden font-sans text-tag font-semibold uppercase tracking-[0.24em] text-on-accent/90 lg:block">
          Ex libris · Your private register of books
        </p>
      </aside>
      <div className="flex items-center justify-center px-s5 py-s6 lg:p-s8">
        <div className="flex min-h-full w-full max-w-105 flex-col gap-s5 lg:min-h-0 lg:gap-s6">
          <p className="auth-kicker max-lg:hidden">Ex libris</p>
          <h1 id="form-title" className="font-serif text-title-sm lg:text-title">
            Sign in
          </h1>
          <p className="-mt-s3 text-muted lg:-mt-s4">Open your private register of books.</p>
          <AuthForm action={signIn} submitLabel="Sign in" labelledBy="form-title" />
          <OrDivider />
          <GoogleButton error={googleError(error)} />
          <p className="text-center text-muted">
            <span aria-hidden="true" className="mb-s2 flex items-center justify-center gap-s3 text-accent-on-ink before:h-px before:w-s8 before:bg-muted after:h-px after:w-s8 after:bg-muted">
              ◆
            </span>
            New here? <Link href="/sign-up" className="auth-link">Create an account</Link>
          </p>
          <p className="mt-auto pt-s5 text-center font-sans text-tag font-semibold uppercase tracking-[0.14em] text-muted lg:hidden">
            Private by design · No feeds, no followers
          </p>
        </div>
      </div>
    </div>
  );
}
