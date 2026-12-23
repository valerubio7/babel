"use client";

import { useActionState } from "react";
import type { AuthFormState } from "./actions";

const label = "flex flex-col gap-s2 font-sans text-label font-semibold uppercase tracking-[0.16em] text-muted";
const input =
  "min-h-13 w-full rounded-control border border-muted bg-surface px-s4 font-serif text-body font-normal normal-case tracking-normal text-ink placeholder:text-muted aria-invalid:border-ink";

export function AuthForm({
  action,
  withName,
  submitLabel,
  labelledBy,
}: {
  action: (prev: AuthFormState, data: FormData) => Promise<AuthFormState>;
  withName?: boolean;
  submitLabel: string;
  /** Id of the page heading that names this form (the form renders no heading of its own). */
  labelledBy: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const describedBy = state.error ? "form-error" : undefined;
  const passwordDescribedBy = [describedBy, withName ? "password-hint" : undefined].filter(Boolean).join(" ") || undefined;
  return (
    <form action={formAction} aria-labelledby={labelledBy} className="flex flex-col gap-s5">
      {state.error && (
        <p
          id="form-error"
          role="alert"
          className="flex items-start gap-s3 rounded-control border border-ink border-l-4 border-l-accent-on-ink bg-accent-on-ink/10 px-s4 py-s3 font-sans text-[15px]/[1.4] font-semibold text-ink"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false" className="mt-0.5 flex-none">
            <path d="M9 1.5 17 16H1z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M9 7v4.2M9 13.2v.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span>{state.error}</span>
        </p>
      )}
      {withName && (
        <label className={label}>
          Name
          <input
            name="name"
            type="text"
            autoComplete="name"
            required
            defaultValue={state.name}
            aria-describedby={describedBy}
            className={input}
          />
        </label>
      )}
      <label className={label}>
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.email}
          aria-describedby={describedBy}
          aria-invalid={state.error ? true : undefined}
          className={input}
        />
      </label>
      <div className="flex flex-col gap-s2">
        <label className={label}>
          Password
          <input
            name="password"
            type="password"
            autoComplete={withName ? "new-password" : "current-password"}
            required
            minLength={withName ? 8 : undefined}
            aria-describedby={passwordDescribedBy}
            aria-invalid={state.error ? true : undefined}
            className={input}
          />
        </label>
        {withName && (
          <span id="password-hint" className="font-sans text-meta text-muted">
            At least 8 characters.
          </span>
        )}
      </div>
      <button type="submit" disabled={pending} className="btn-primary min-h-13 w-full disabled:opacity-60">
        {submitLabel}
      </button>
    </form>
  );
}
