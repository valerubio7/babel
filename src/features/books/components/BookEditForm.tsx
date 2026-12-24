"use client";

import Link from "next/link";
import { useActionState, useEffect, useState, useSyncExternalStore } from "react";
import { saveBook } from "./detail-actions";
import type { getBook } from "../queries";
import { FieldError, FORMATS, GHOST, INPUT, MAX_UPLOAD_BYTES, REMOVE, STATUSES, UPLOAD_HINT } from "./AddBookForm";
import { BOOKPLATE, COVER, PILL_RADIO, PILL_TRACK, PLATE_EDIT } from "./detail-classes";
import { StatusIcon } from "./StatusIcon";

const noop = () => () => {};
type Book = NonNullable<Awaited<ReturnType<typeof getBook>>>;

/**
 * The edit view: cover plate (upload or "Choose another edition") and bookplate fields as one form posting `updateBook`.
 * `pickedCoverId` and `pickedPreview` come from the edition search (`?coverId=`); a chosen file wins over them, as on the server.
 * A plain form post works without JavaScript; useActionState adds in-place errors and the preview of a chosen file.
 */
export function BookEditForm({
  book,
  titleId,
  pickedCoverId,
  pickedPreview,
  cancelHref,
  searchHref,
  className,
  platePad,
  modal,
}: {
  book: Book;
  titleId: string;
  pickedCoverId: number | null;
  pickedPreview: string | null;
  cancelHref: string;
  searchHref: string;
  className: string;
  platePad: string;
  modal: boolean;
}) {
  const [state, formAction, pending] = useActionState(saveBook, {});
  const v = state.values;
  const e = state.errors ?? {};
  const H = modal ? "h2" : "h1";
  const hydrated = useSyncExternalStore(noop, () => true, () => false); // add/remove only exist with JS

  // Same author rows as the add form: the stored ones, plus one empty row to type a new one (the only way to add an author without JS).
  const [rows, setRows] = useState(() => [...(v?.authors ?? book.authors), ""].map((value, i) => ({ id: i, value })));
  const [nextId, setNextId] = useState(rows.length);

  // Object URL of the chosen file for the preview; the effect revokes it when it changes and on unmount.
  const [ownUrl, setOwnUrl] = useState<string | null>(null);
  const [ownName, setOwnName] = useState<string | null>(null);
  const [tooBig, setTooBig] = useState(false); // bodies over the 6 MB Server Action limit end in a generic error page: stop them here
  useEffect(() => () => void (ownUrl && URL.revokeObjectURL(ownUrl)), [ownUrl]);
  const onFile = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const f = ev.target.files?.[0];
    const over = !!f && f.size > MAX_UPLOAD_BYTES;
    if (over) ev.target.value = "";
    setTooBig(over);
    setOwnUrl(f && !over ? URL.createObjectURL(f) : null);
    setOwnName(f && !over ? f.name : null);
  };
  const coverErrors = tooBig ? ["That image is larger than 5 MB."] : [...(e.cover ?? []), ...(e.coverId ?? [])];
  const coverDescribedBy = `cover-hint${coverErrors.length ? " cover-error" : ""}`;
  const previewSrc = ownUrl ?? pickedPreview ?? book.coverUrl;
  const coverId = v?.coverId ?? (pickedCoverId ? String(pickedCoverId) : "");

  return (
    <form
      action={formAction}
      noValidate
      aria-label="Edit book"
      onReset={() => {
        setOwnUrl(null); // React resets the form after an action: the file input is empty again
        setOwnName(null);
      }}
      className={className}
    >
      <input type="hidden" name="bookId" value={book.id} />
      {coverId && <input type="hidden" name="coverId" value={coverId} />}

      <div className={`${PLATE_EDIT} ${platePad} gap-s3!`}>
        <div className="flex w-full justify-center">
          <span className={`${COVER} ${modal ? "max-w-[220px]" : "max-w-[260px]"} max-[760px]:max-w-[220px]`}>
            {/* Plain img: our own cover, a blob of the chosen file or an Open Library preview. Decorative: the heading carries the name. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewSrc} width={book.coverWidth} height={book.coverHeight} alt="" className="block h-auto w-full" />
          </span>
        </div>
        <div className="grid w-full max-w-[400px] justify-items-stretch gap-s3 text-center">
          <p className="field-label m-0">Cover</p>
          <label className="btn-ghost px-s4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-3 has-[:focus-visible]:outline-accent-on-ink">
            Upload another image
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
          <Link href={searchHref} prefetch={false} className="btn-ghost px-s4">
            Choose another edition
          </Link>
          <p id="cover-hint" className="font-sans text-meta text-muted">
            {ownName ?? UPLOAD_HINT} The current cover file is deleted when you save.
          </p>
          <FieldError id="cover-error" messages={coverErrors} />
          {v?.uploaded && (state.errors || state.error) && (
            <p className="font-sans text-meta text-ink">Choose the image file again: your browser can&apos;t keep it after an error.</p>
          )}
        </div>
      </div>

      <section aria-labelledby="edit-title" className={`${BOOKPLATE} p-s5! max-[760px]:p-s5!`}>
        <p className="auth-kicker mb-s2">Ex libris · Editing</p>
        <H id="edit-title" className="mb-s3 font-serif text-title-sm">
          Edit book
        </H>
        <span id={titleId} className="sr-only">
          {book.title}
        </span>

        {state.error && (
          <p role="alert" className="alert mb-s4">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false" className="mt-0.5 flex-none">
              <path d="M9 1.5 17 16H1z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M9 7v4.2M9 13.2v.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span>{state.error}</span>
          </p>
        )}

        <div className="grid gap-y-s3">
          <div className="min-w-0">
            <label htmlFor="title" className="field-label">
              Title
            </label>
            <input
              id="title"
              name="title"
              type="text"
              autoFocus
              defaultValue={v?.title ?? book.title}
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
                  <input
                    name="author"
                    type="text"
                    aria-label={`Author ${i + 1}`}
                    value={row.value}
                    onChange={(ev) => setRows(rows.map((r) => (r.id === row.id ? { ...r, value: ev.target.value } : r)))}
                    className={INPUT}
                  />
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

          <div className="flex flex-wrap gap-x-s6 gap-y-s3">
            <fieldset aria-describedby={e.status ? "status-error" : undefined} className="min-w-0">
              <legend className="field-label">Status</legend>
              <div className={PILL_TRACK}>
                {STATUSES.map(([value, label]) => (
                  <label key={value} className={PILL_RADIO}>
                    <input type="radio" name="status" value={value} defaultChecked={(v?.status || book.status) === value} className="sr-only" />
                    <StatusIcon status={value} />
                    {label}
                  </label>
                ))}
              </div>
              <FieldError id="status-error" messages={e.status} />
            </fieldset>

            <fieldset aria-describedby={e.format ? "format-error" : undefined} className="min-w-0">
              <legend className="field-label">Format</legend>
              <div className={`${PILL_TRACK} ${e.format ? "shadow-[0_0_0_1px_var(--color-ink)]" : ""}`}>
                {FORMATS.map(([value, label]) => (
                  <label key={value} className={PILL_RADIO}>
                    <input type="radio" name="format" value={value} defaultChecked={(v?.format || book.format) === value} className="sr-only" />
                    {label}
                  </label>
                ))}
              </div>
              <FieldError id="format-error" messages={e.format} />
            </fieldset>
          </div>
        </div>

        <div className="mt-s5 flex items-center justify-between gap-s4 border-t border-line pt-s4 max-[760px]:flex-col-reverse max-[760px]:items-stretch">
          <Link href={cancelHref} prefetch={false} className="btn-ghost">
            Cancel
          </Link>
          <button type="submit" disabled={pending} className="btn-primary disabled:cursor-default disabled:opacity-60">
            {pending ? "Saving…" : "Save changes"}
          </button>
        </div>
        <div className="mt-s4 flex border-t border-line pt-s3">
          <Link href={`${cancelHref}?delete=1`} prefetch={false} className="btn-quiet">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className="flex-none">
              <path d="M2.5 4.5h11M6 4.5V3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5M4 4.5l.6 8.4a1 1 0 0 0 1 .9h4.8a1 1 0 0 0 1-.9l.6-8.4M6.7 7v4M9.3 7v4" />
            </svg>
            Delete book
          </Link>
        </div>
      </section>
    </form>
  );
}
