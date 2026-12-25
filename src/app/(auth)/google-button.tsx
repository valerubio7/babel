"use client";

import { useActionState } from "react";
import { signInWithGoogle } from "./actions";

/** "Continue with Google": a plain form, so it works without JavaScript like the other auth forms. */
export function GoogleButton({ error }: { error?: string }) {
  const [state, formAction, pending] = useActionState(signInWithGoogle, { error });
  return (
    <form action={formAction} className="flex flex-col gap-s3">
      {state.error && (
        <p role="alert" className="rounded-control border border-ink border-l-4 border-l-accent-on-ink bg-accent-on-ink/10 px-s4 py-s3 font-sans text-[15px]/[1.4] font-semibold text-ink">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-ghost min-h-13 w-full gap-s3 disabled:opacity-60">
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z" />
          <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.8l7.9-6.2z" />
          <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z" />
        </svg>
        Continue with Google
      </button>
    </form>
  );
}
