"use client";

import { useActionState, useEffect, useState, useSyncExternalStore } from "react";
import { createBook, type CreateBookState } from "../actions";
import type { EditionCandidate } from "@/lib/openlibrary";
import { PREVIEW } from "./EditionCard";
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

const FILE =
  "block w-full text-meta file:mr-s4 file:min-h-11 file:cursor-pointer file:rounded-pill file:border file:border-ink file:bg-transparent file:px-s4 file:text-meta file:text-ink";
const UPLOAD_HINT = "JPEG, PNG, WebP, AVIF or GIF, up to 5 MB.";
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // same limit createBook enforces on the server

/**
 * Edit form with the large cover preview beside it: for the picked edition (optional own image), or manual (`candidate` absent, image required).
 * A plain form post works without JavaScript; useActionState adds in-place errors and the preview of a chosen file.
 */
export function AddBookForm({ candidate, initialTitle = "" }: { candidate?: EditionCandidate; initialTitle?: string }) {
  const [state, formAction, pending] = useActionState<CreateBookState, FormData>(createBook, {});
  const hydrated = useSyncExternalStore(noop, () => true, () => false); // add/remove only exist with JS
  const v = state.values;
  const e = state.errors ?? {};

  // One extra empty row to type a new author. Keys only identify rows; the values are the inputs'.
  const [rows, setRows] = useState(() => [...(v?.authors ?? candidate?.authors ?? []), ""].map((value, i) => ({ id: i, value })));
  const [nextId, setNextId] = useState(rows.length);

  // Object URL of the chosen file for the large preview; the effect revokes it when it changes and on unmount.
  const [ownUrl, setOwnUrl] = useState<string | null>(null);
  // Bodies over Next's 6 MB Server Action limit end in a generic error page that loses the form; stop them here.
  const [tooBig, setTooBig] = useState(false);
  useEffect(() => () => void (ownUrl && URL.revokeObjectURL(ownUrl)), [ownUrl]);
  const previewSrc = ownUrl ?? candidate?.coverPreviewUrl;
  const coverErrors = tooBig ? ["That image is larger than 5 MB."] : [...(e.cover ?? []), ...(e.coverId ?? [])];

  return (
    <div className="mb-s8 grid grid-cols-[minmax(200px,280px)_minmax(0,560px)] gap-s7 max-[760px]:grid-cols-1 max-[760px]:gap-s5">
      <div className="max-[760px]:max-w-[200px]">
        <span className={PREVIEW}>
          {previewSrc ? (
            // Plain img: a remote or blob preview. Decorative: the form carries the name.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewSrc} width={200} height={300} alt="" loading="eager" decoding="async" className="block h-full w-full object-cover" />
          ) : (
            <span className="flex h-full items-center justify-center px-s4 text-center text-meta text-muted">Your cover image</span>
          )}
        </span>
      </div>
      <form
        action={formAction}
        noValidate
        aria-labelledby="edit-title"
        onReset={() => setOwnUrl(null)} // React resets the form after an action: the file input is empty again
        className="flex min-w-0 flex-col gap-s5"
      >
        <h2 id="edit-title" className="font-serif text-section-sm sm:text-section">
          {candidate ? "Edit and save" : "Add the book manually"}
        </h2>
        {state.error && (
          <p role="alert" className="rounded-band border border-ink px-s4 py-s3 text-body">
            {state.error}
          </p>
        )}
        {candidate && <input type="hidden" name="coverId" value={v?.coverId ?? candidate.coverId} />}

        <div>
          <label htmlFor="title" className={LEGEND}>
            Title
          </label>
          <input
            id="title"
            name="title"
            type="text"
            defaultValue={v?.title ?? candidate?.title ?? initialTitle}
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
          <label htmlFor="cover" className={LEGEND}>
            {candidate ? "Use my own image instead" : "Cover image"}
          </label>
          <input
            id="cover"
            name="cover"
            type="file"
            accept="image/*"
            required={!candidate}
            aria-invalid={coverErrors.length ? true : undefined}
            aria-describedby={`cover-hint${coverErrors.length ? " cover-error" : ""}`}
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              const over = !!f && f.size > MAX_UPLOAD_BYTES;
              if (over) ev.target.value = "";
              setTooBig(over);
              setOwnUrl(f && !over ? URL.createObjectURL(f) : null);
            }}
            className={FILE}
          />
          <p id="cover-hint" className="mt-s2 text-meta text-muted">
            {UPLOAD_HINT}
          </p>
          <FieldError id="cover-error" messages={coverErrors} />
          {v?.uploaded && (state.errors || state.error) && (
            <p className="mt-s2 text-meta text-ink">Choose the image file again: your browser can&apos;t keep it after an error.</p>
          )}
        </div>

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
    </div>
  );
}
