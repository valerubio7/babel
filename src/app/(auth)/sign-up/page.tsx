import Link from "next/link";
import { Seal } from "@/components/brand/Seal";
import { signUp } from "../actions";
import { AuthForm } from "../auth-form";
import { GoogleButton } from "../google-button";
import { OrDivider } from "../or-divider";

export default function SignUpPage() {
  return (
    <div className="relative flex min-h-dvh items-center justify-center px-s4 py-s7">
      {/* Honeycomb of hexagonal galleries: decorative. */}
      <svg aria-hidden="true" focusable="false" className="absolute inset-0 size-full">
        <defs>
          <pattern id="honeycomb" width="55.43" height="96" patternUnits="userSpaceOnUse">
            <path d="M27.71 0L55.43 16V48L27.71 64L0 48V16zM27.71 64V96" fill="none" className="stroke-line" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#honeycomb)" />
      </svg>
      <div className="relative flex w-full max-w-140 flex-col items-center gap-s4 border border-ink bg-surface px-s5 pt-s7 pb-s6 text-center shadow-[inset_0_0_0_8px_var(--color-surface),inset_0_0_0_9px_var(--color-ink)] sm:px-s8">
        <Seal size={64} className="text-accent-on-ink" />
        <p className="auth-kicker w-full justify-center">Ex libris</p>
        <h1 id="form-title" className="font-serif text-title-sm sm:text-[44px]/[1.05]">
          Create account
        </h1>
        <p className="-mt-s1 text-body text-muted italic">Every register begins with a name on the flyleaf.</p>
        <div className="mt-s2 w-full text-left">
          <AuthForm action={signUp} withName submitLabel="Create account" labelledBy="form-title" />
        </div>
        <div className="flex w-full flex-col gap-s4">
          <OrDivider />
          <GoogleButton />
        </div>
        <p className="text-muted">
          Already have an account? <Link href="/sign-in" className="auth-link">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
