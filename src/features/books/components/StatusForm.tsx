"use client";

import { useActionState, useState } from "react";
import { changeStatus } from "./detail-actions";
import { STATUS_LABEL, type Status } from "../filters";
import { PILL_BUTTON, PILL_TRACK } from "./detail-classes";
import { StatusIcon } from "./StatusIcon";

/**
 * The three status pills as one form: each is a submit button of `changeStatus` (`updateStatus` plus that revalidation), so it works as a plain form post without JavaScript.
 * With JavaScript the pill moves at once and "Saved: <status>" is announced; the action revalidates /library, so the grid behind the window follows.
 */
export function StatusForm({ bookId, status }: { bookId: string; status: Status }) {
  const [state, formAction] = useActionState(changeStatus, {});
  const [choice, setChoice] = useState<Status | null>(null);
  const current = state.error ? status : (choice ?? status); // a refused change falls back to what is stored

  return (
    <form action={formAction} aria-label="Reading status" className="flex min-w-0 flex-wrap items-center gap-x-s4 gap-y-s2">
      <input type="hidden" name="bookId" value={bookId} />
      <div className={PILL_TRACK}>
        {(Object.keys(STATUS_LABEL) as Status[]).map((value) => (
          <button
            key={value}
            type="submit"
            name="status"
            value={value}
            aria-pressed={current === value}
            onClick={() => setChoice(value)}
            className={PILL_BUTTON}
          >
            <StatusIcon status={value} />
            {STATUS_LABEL[value]}
          </button>
        ))}
      </div>
      <p role="status" className="inline-flex items-center gap-s2 font-sans text-meta font-semibold text-success">
        {state.message && (
          <>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className="flex-none">
              <path d="M3 8.5l3.2 3.2L13 4.5" />
            </svg>
            {state.message}
          </>
        )}
      </p>
      {state.error && (
        <p role="alert" className="font-sans text-meta font-semibold text-ink">
          {state.error}
        </p>
      )}
    </form>
  );
}
