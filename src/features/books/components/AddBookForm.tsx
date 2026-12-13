"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import { createBook, type CreateBookState } from "../actions";
import type { EditionCandidate } from "@/lib/openlibrary";
import { StatusIcon } from "./StatusIcon";

const noop = () => () => {};
const STATUSES = [
  ["pending", "Pending"],
  ["reading", "Reading"],
  ["finished", "Finished"],
] as const;
const FORMATS = [
  ["physical", "Physical"],
  ["digital", "Digital"],
] as const;

const INPUT = "min-h-11 w-full rounded-pill border border-line bg-surface px-s5 py-s3 placeholder:text-muted aria-invalid:border-ink";
const LEGEND = "mb-s2 text-label uppercase tracking-[.12em] text-muted";
const GHOST = "min-h-11 cursor-pointer rounded-pill border border-ink px-s4 text-meta text-ink";
const CHIP =
  "inline-flex min-h-11 cursor-pointer items-center gap-s2 rounded-pill px-s4 text-meta text-muted hover:text-ink " +
  "has-[:checked]:bg-ink has-[:checked]:text-paper has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-ink";

function FieldError({ id, messages }: { id: string; messages?: string[] }) {
  return messages?.length ? (
    <p id={id} className="mt-s2 text-meta text-ink">
      {messages.join(" ")}
    </p>
  ) : null;
}

/** Edit form for the picked edition. A plain form post works without JavaScript; useActionState adds in-place errors. */
export function AddBookForm({ candidate }: { candidate: EditionCandidate }) {
  const [state, formAction, pending] = useActionState<CreateBookState, FormData>(createBook, {});
  const hydrated = useSyncExternalStore(noop, () => true, () => false); // add/remove only exist with JS
  const v = state.values;
  const e = state.errors ?? {};

  // One extra empty row to type a new author. Keys only identify rows; the values are the inputs'.
  const [rows, setRows] = useState(() => [...(v?.authors ?? candidate.authors), ""].map((value, i) => ({ id: i, value })));
  const [nextId, setNextId] = useState(rows.length);

  return (
    <form action={formAction} noValidate aria-labelledby="edit-title" className="flex min-w-0 flex-col gap-s5">
      <h2 id="edit-title" className="font-serif text-section-sm sm:text-section">
        Edit and save
      </h2>
      {state.error && (
        <p role="alert" className="rounded-band border border-ink px-s4 py-s3 text-body">
          {state.error}
        </p>
      )}
      <input type="hidden" name="coverId" value={v?.coverId ?? candidate.coverId} />
      <FieldError id="cover-error" messages={e.coverId} />

      <div>
        <label htmlFor="title" className={LEGEND}>
          Title
        </label>
        <input
          id="title"
          name="title"
          type="text"
          defaultValue={v?.title ?? candidate.title}
          aria-invalid={e.title ? true : undefined}
          aria-describedby={e.title ? "title-error" : undefined}
          className={INPUT}
        />
        <FieldError id="title-error" messages={e.title} />
      </div>

      <fieldset aria-describedby={e.authors ? "authors-error" : undefined}>
        <legend className={LEGEND}>Authors</legend>
        <div className="flex flex-col gap-s2">
          {rows.map((row, i) => (
            <div key={row.id} className="flex gap-s2">
              <input
                name="author"
                type="text"
                aria-label={`Author ${i + 1}`}
                value={row.value}
                onChange={(ev) => setRows(rows.map((r) => (r.id === row.id ? { ...r, value: ev.target.value } : r)))}
                className={INPUT}
              />
              {hydrated && rows.length > 1 && (
                <button type="button" onClick={() => setRows(rows.filter((r) => r.id !== row.id))} aria-label={`Remove author ${i + 1}`} className={GHOST}>
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
        {hydrated && (
          <button
            type="button"
            onClick={() => {
              setRows([...rows, { id: nextId, value: "" }]);
              setNextId(nextId + 1);
            }}
            className={`${GHOST} mt-s2`}
          >
            Add author
          </button>
        )}
        <FieldError id="authors-error" messages={e.authors} />
      </fieldset>

      <fieldset aria-describedby={e.status ? "status-error" : undefined}>
        <legend className={LEGEND}>Status</legend>
        <div className="inline-flex flex-wrap gap-s1 rounded-pill bg-band p-s1">
          {STATUSES.map(([value, label]) => (
            <label key={value} className={CHIP}>
              <input type="radio" name="status" value={value} defaultChecked={(v?.status || "pending") === value} className="sr-only" />
              <StatusIcon status={value} />
              {label}
            </label>
          ))}
        </div>
        <FieldError id="status-error" messages={e.status} />
      </fieldset>

      <fieldset aria-describedby={e.format ? "format-error" : undefined}>
        <legend className={LEGEND}>Format</legend>
        <div className="inline-flex flex-wrap gap-s1 rounded-pill bg-band p-s1">
          {FORMATS.map(([value, label]) => (
            <label key={value} className={CHIP}>
              <input type="radio" name="format" value={value} defaultChecked={v?.format === value} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
        <FieldError id="format-error" messages={e.format} />
      </fieldset>

      <div>
        <button
          type="submit"
          disabled={pending}
          className="min-h-11 cursor-pointer rounded-pill bg-ink px-s5 text-meta font-semibold text-paper hover:bg-ink-hover disabled:cursor-default disabled:opacity-60 max-[760px]:w-full"
        >
          {pending ? "Saving…" : "Save book"}
        </button>
      </div>
    </form>
  );
}
