"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, useSyncExternalStore } from "react";
import type { CreateBookState } from "../actions";
import { addBook } from "./detail-actions";
import type { EditionCandidate } from "@/lib/openlibrary";
import { AuthorInput } from "./AuthorInput";
import { DropZone } from "./DropZone";
import { PREVIEW } from "./EditionCard";
import { StatusIcon } from "./StatusIcon";

const noop = () => () => {};
export const STATUSES = [
  ["pending", "Pending"],
  ["reading", "Reading"],
  ["finished", "Finished"],
] as const;
export const FORMATS = [
  ["physical", "Physical"],
  ["digital", "Digital"],
] as const;

export const GHOST = "btn-ghost px-s4";
export const REMOVE = "min-h-11 cursor-pointer px-s2 font-sans text-meta text-muted color-fade underline underline-offset-4 hover:text-accent-on-ink";
/** Form field: the shared `field-input` at the 44px touch minimum (the auth fields keep their 52px). */
export const INPUT = "field-input min-h-11!";
export const SEG = "inline-flex flex-wrap gap-s1 rounded-control bg-band p-s1 max-[760px]:flex";
export const CHIP =
  "inline-flex min-h-11 cursor-pointer items-center gap-s2 rounded-control px-s4 font-sans text-meta text-muted color-fade hover:text-ink " +
  "has-[:checked]:bg-ink has-[:checked]:text-paper has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-accent-on-ink max-[760px]:flex-1 max-[760px]:justify-center";

export function FieldError({ id, messages }: { id: string; messages?: string[] }) {
  return messages?.length ? (
    <p id={id} className="mt-s2 font-sans text-meta font-semibold text-ink">
      {messages.join(" ")}
    </p>
  ) : null;
}

export const UPLOAD_HINT = "JPEG, PNG, WebP, AVIF or GIF, up to 5 MB.";
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // same limit createBook enforces on the server

/**
 * The card body once an edition is picked (`candidate`, optional own image) or on the manual path (`candidate` absent, image required):
 * header, form grid and footer. A plain form post works without JavaScript; useActionState adds in-place errors and the preview of a chosen file.
 */
export function AddBookForm({
  candidate,
  initialTitle = "",
  changeHref,
  backHref,
  submissionToken,
  note,
  authorNames = [],
}: {
  candidate?: EditionCandidate;
  initialTitle?: string;
  changeHref?: string;
  backHref?: string;
  submissionToken: string;
  note?: string;
  /** The user's existing author names, for the suggestions. */
  authorNames?: string[];
}) {
  const [state, formAction, pending] = useActionState<CreateBookState, FormData>(addBook, {});
  const hydrated = useSyncExternalStore(noop, () => true, () => false); // add/remove only exist with JS
  const v = state.values;
  const e = state.errors ?? {};

  // One extra empty row to type a new author. Keys only identify rows; the values are the inputs'.
  const [rows, setRows] = useState(() => [...(v?.authors ?? candidate?.authors ?? []), ""].map((value, i) => ({ id: i, value })));
  const [nextId, setNextId] = useState(rows.length);

  // Object URL of the chosen file for the preview; the effect revokes it when it changes and on unmount.
  const [ownUrl, setOwnUrl] = useState<string | null>(null);
  const [ownName, setOwnName] = useState<string | null>(null);
  // Bodies over Next's 6 MB Server Action limit end in a generic error page that loses the form; stop them here.
  const [tooBig, setTooBig] = useState(false);
  useEffect(() => () => void (ownUrl && URL.revokeObjectURL(ownUrl)), [ownUrl]);
  const previewSrc = ownUrl ?? candidate?.coverPreviewUrl;
  const coverErrors = tooBig ? ["That image is larger than 5 MB."] : [...(e.cover ?? []), ...(e.coverId ?? [])];
  const onFile = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0];
    const over = !!f && f.size > MAX_UPLOAD_BYTES;
    if (over) ev.target.value = "";
    setTooBig(over);
    setOwnUrl(f && !over ? URL.createObjectURL(f) : null);
    setOwnName(f && !over ? f.name : null);
  };
  const coverDescribedBy = `cover-hint${coverErrors.length ? " cover-error" : ""}`;
  const coverNotes = (
    <>
      <FieldError id="cover-error" messages={coverErrors} />
      {v?.uploaded && (state.errors || state.error) && (
        <p className="mt-s2 font-sans text-meta text-ink">Choose the image file again: your browser can&apos;t keep it after an error.</p>
      )}
    </>
  );

  // Everything after the header: error, hidden inputs, fields and the Save row. Same DOM order in both layouts.
  const body = (
    <>
      {state.error && (
        <p role="alert" className="alert mt-s4">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false" className="mt-0.5 flex-none">
            <path d="M9 1.5 17 16H1z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M9 7v4.2M9 13.2v.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <span>{state.error}</span>
        </p>
      )}
      <input type="hidden" name="submissionToken" value={v?.submissionToken || submissionToken} />
      {candidate && <input type="hidden" name="coverId" value={v?.coverId ?? candidate.coverId} />}

      <div className="mt-s4 grid grid-cols-2 gap-x-s6 gap-y-s4 max-[760px]:grid-cols-1">
        <div className="min-w-0">
          <label htmlFor="title" className="field-label">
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

        <fieldset aria-describedby={e.authors ? "authors-error" : undefined} className="min-w-0">
          <legend className="field-label">Authors</legend>
          <div className="flex flex-col gap-s2">
            {rows.map((row, i) => (
              <div key={row.id} className="flex gap-s2">
                <AuthorInput label={`Author ${i + 1}`} value={row.value} onChange={(value) => setRows(rows.map((r) => (r.id === row.id ? { ...r, value } : r)))} names={authorNames} />
                {hydrated && rows.length > 1 && (
                  <button type="button" onClick={() => setRows(rows.filter((r) => r.id !== row.id))} aria-label={`Remove author ${i + 1}`} className={REMOVE}>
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

        <fieldset aria-describedby={e.status ? "status-error" : undefined} className="min-w-0">
          <legend className="field-label">Status</legend>
          <div className={SEG}>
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

        <fieldset aria-describedby={e.format ? "format-error" : undefined} className="min-w-0">
          <legend className="field-label">Format</legend>
          <div className={`${SEG} ${e.format ? "shadow-[0_0_0_1px_var(--color-ink)]" : ""}`}>
            {FORMATS.map(([value, label]) => (
              <label key={value} className={CHIP}>
                <input type="radio" name="format" value={value} defaultChecked={v?.format === value} className="sr-only" />
                {label}
              </label>
            ))}
          </div>
          <FieldError id="format-error" messages={e.format} />
        </fieldset>
      </div>

      <div className="mt-s5 flex items-center justify-end border-t border-line pt-s4 max-[760px]:flex-col max-[760px]:items-stretch">
        <button type="submit" disabled={pending} className="btn-primary disabled:cursor-default disabled:opacity-60">
          {pending ? "Saving…" : "Save book"}
        </button>
      </div>
    </>
  );

  return (
    <form
      action={formAction}
      noValidate
      aria-label={candidate ? "Edit and save" : "Add the book manually"}
      onReset={() => {
        setOwnUrl(null); // React resets the form after an action: the file input is empty again
        setOwnName(null);
      }}
      className="min-w-0"
    >
      {candidate ? (
        <div className="grid grid-cols-[180px_1fr] items-start gap-x-s6 gap-y-s4 max-[760px]:grid-cols-1">
          <div className="min-w-0">
            <span className={`${PREVIEW} max-[760px]:w-24`}>
              {/* Plain img: a remote or blob preview. Decorative: the heading carries the name. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewSrc} width={160} height={240} alt="" loading="eager" decoding="async" className="block h-full w-full object-cover" />
            </span>
            <label className="btn-ghost mt-s3 whitespace-normal! px-s3! py-s2! text-center leading-snug! has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-accent-on-ink">
              Use my own image instead
              <input
                id="cover"
                name="cover"
                type="file"
                accept="image/*"
                aria-invalid={coverErrors.length ? true : undefined}
                aria-describedby={coverDescribedBy}
                onChange={onFile}
                className="sr-only"
              />
            </label>
            <p id="cover-hint" className="mt-s2 font-sans text-meta text-muted">
              {ownName ?? UPLOAD_HINT}
            </p>
            {coverNotes}
          </div>
          <div className="min-w-0">
            <p className="auth-kicker mb-s2">Your edition</p>
            <h1 id="edit-title" className="font-serif text-title-sm max-[760px]:text-section-sm">
              {candidate.title || "Add this edition"}
            </h1>
            {note && <p className="mt-s1 font-sans text-meta text-ink">{note}</p>}
            {candidate.authors.length > 0 && <p className="mt-s1 font-sans text-meta text-muted">{candidate.authors.join(", ")}</p>}
            {changeHref && (
              <Link href={changeHref} prefetch={false} className="auth-link py-s2!">
                ← Change edition
              </Link>
            )}
            {body}
          </div>
        </div>
      ) : (
        <>
          {backHref && (
            <Link href={backHref} prefetch={false} className="inline-flex min-h-11 items-center font-sans text-meta text-muted color-fade hover:text-ink">
              ← Back to search
            </Link>
          )}
          <h1 id="edit-title" className="font-serif text-title-sm">
            Add it manually
          </h1>
          <p className="mt-s1 text-body text-muted">Add your own cover and fill in the rest.</p>
          <div className="mt-s4">
            <DropZone preview={ownUrl} fileName={ownName} hint={UPLOAD_HINT} required describedBy={coverDescribedBy} invalid={coverErrors.length > 0} onChange={onFile} />
            {coverNotes}
          </div>
          {body}
        </>
      )}
    </form>
  );
}
