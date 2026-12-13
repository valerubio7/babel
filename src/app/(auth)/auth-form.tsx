"use client";

import { useActionState } from "react";
import type { AuthFormState } from "./actions";

const input =
  "min-h-11 w-full rounded-pill border border-line bg-surface px-s5 py-s3 placeholder:text-muted";

export function AuthForm({
  action,
  withName,
  submitLabel,
  title,
}: {
  action: (prev: AuthFormState, data: FormData) => Promise<AuthFormState>;
  withName?: boolean;
  submitLabel: string;
  title: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} aria-labelledby="form-title" className="flex flex-col gap-s4">
      <h1 id="form-title" className="font-serif text-title-sm sm:text-title">
        {title}
      </h1>
      {state.error && (
        <p id="form-error" role="alert" className="text-body text-ink">
          {state.error}
        </p>
      )}
      {withName && (
        <label className="flex flex-col gap-s2 text-meta text-muted">
          Name
          <input
            name="name"
            type="text"
            autoComplete="name"
            required
            defaultValue={state.name}
            aria-describedby={state.error ? "form-error" : undefined}
            className={input}
          />
        </label>
      )}
      <label className="flex flex-col gap-s2 text-meta text-muted">
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.email}
          aria-describedby={state.error ? "form-error" : undefined}
          aria-invalid={state.error ? true : undefined}
          className={input}
        />
      </label>
      <label className="flex flex-col gap-s2 text-meta text-muted">
        Password
        <input
          name="password"
          type="password"
          autoComplete={withName ? "new-password" : "current-password"}
          required
          minLength={withName ? 8 : undefined}
          aria-describedby={state.error ? "form-error" : undefined}
          aria-invalid={state.error ? true : undefined}
          className={input}
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 cursor-pointer rounded-pill bg-ink px-s5 text-meta font-semibold text-paper hover:bg-ink-hover disabled:opacity-60"
      >
        {submitLabel}
      </button>
    </form>
  );
}
