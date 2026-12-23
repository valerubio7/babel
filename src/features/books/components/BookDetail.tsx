import Form from "next/form";
import Link from "next/link";
import { coverPreviewUrl, type EditionCandidate } from "@/lib/openlibrary";
import { FORMAT_LABEL, authorLine } from "../filters";
import type { getBook } from "../queries";
import { BookEditForm } from "./BookEditForm";
import { DeleteConfirm } from "./DeleteConfirm";
import { BOOKPLATE, COVER, PLATE_VIEW, SPREAD } from "./detail-classes";
import { EditionCard } from "./EditionCard";
import { SealShapes } from "@/components/brand/Seal";
import { StatusForm } from "./StatusForm";

type Book = NonNullable<Awaited<ReturnType<typeof getBook>>>;

/** What the edition search inside the edit view shows (`?edit=1&q=`): the query, the editions found or the message. */
export type EditionSearch = { q: string; candidates: EditionCandidate[]; problem: string | null };

// UTC so the server and the browser print the same date (as the library's captions do).
const fmtDate = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

const ICON = { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, focusable: false, className: "flex-none" } as const;

/**
 * The book detail, one component for the full page (direct load, `modal={false}`) and for the floating window (`modal`): the cover plate and the bookplate.
 * The view is chosen by the URL, so every state is a plain link or form and works without JavaScript:
 * `?edit=1` the edit form (`&q=` the edition search, `&coverId=` a picked edition), `?delete=1` the confirmation over the detail.
 * The heading is `h1` on the page and `h2` in the window, always with `titleId`, which names the dialog.
 */
export function BookDetail({
  book,
  titleId,
  modal,
  edit,
  deleting,
  search,
  pickedCoverId,
}: {
  book: Book;
  titleId: string;
  modal: boolean;
  edit: boolean;
  deleting: boolean;
  search: EditionSearch | null;
  pickedCoverId: number | null;
}) {
  const H = modal ? "h2" : "h1";
  const base = `/library/${book.id}`;
  const gap = modal ? "gap-s6" : "gap-s7 max-[760px]:gap-s5";
  const platePad = modal ? "px-s6 pb-s5 pt-s6" : "px-s8 pb-s6 pt-s7";
  const coverMax = modal ? "max-w-[300px]" : "max-w-[400px]";

  if (edit && search) {
    // "Choose another edition": a GET search (client navigation with JavaScript, a plain form without) and rows that link back with the picked cover.
    return (
      <section aria-labelledby={titleId} className={`${BOOKPLATE} mx-auto w-full max-w-[880px]`}>
        <Link href={`${base}?edit=1`} prefetch={false} className="inline-flex min-h-11 items-center font-sans text-meta text-muted hover:text-ink">
          ← Back to editing
        </Link>
        <span id={titleId} className="sr-only">
          {book.title}
        </span>
        <H className="mt-s2 font-serif text-title-sm">Choose another edition</H>
        <Form action={base} role="search" className="mt-s5">
          <input type="hidden" name="edit" value="1" />
          <label htmlFor="edition-q" className="field-label">
            Search by title or ISBN
          </label>
          <div className="flex gap-s2 max-[480px]:flex-col">
            <input
              id="edition-q"
              name="q"
              type="search"
              autoComplete="off"
              autoFocus
              defaultValue={search.q}
              aria-describedby={search.problem ? "edition-problem" : undefined}
              aria-invalid={search.problem ? true : undefined}
              className="field-input min-w-0 flex-1"
            />
            <button type="submit" className="btn-primary">
              Search
            </button>
          </div>
          {search.problem && (
            <p id="edition-problem" className="mt-s2 font-sans text-meta font-semibold text-ink">
              {search.problem}
            </p>
          )}
        </Form>
        {!search.problem && search.candidates.length === 0 && (
          <p className="mt-s6 font-serif text-empty">No editions with a cover found for “{search.q.trim()}”.</p>
        )}
        {search.candidates.length > 0 && (
          <>
            <h3 className="mt-s6 font-serif text-section">
              {search.candidates.length} {search.candidates.length === 1 ? "edition" : "editions"} for “{search.q.trim()}”
            </h3>
            <p className="mt-s2 font-sans text-meta text-muted">Choose the one that matches your copy. The current cover file is deleted when you save.</p>
            <ul className="mt-s4 list-none border-b border-line">
              {search.candidates.map((c) => (
                <li key={c.coverId}>
                  <EditionCard candidate={c} href={`${base}?${new URLSearchParams({ edit: "1", coverId: String(c.coverId) })}`} />
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    );
  }

  if (edit) {
    return (
      <BookEditForm
        book={book}
        titleId={titleId}
        pickedCoverId={pickedCoverId}
        pickedPreview={pickedCoverId ? coverPreviewUrl(pickedCoverId) : null}
        cancelHref={base}
        searchHref={`${base}?${new URLSearchParams({ edit: "1", q: book.title })}`}
        className={`${SPREAD} ${gap}`}
        platePad={platePad}
        modal={modal}
      />
    );
  }

  return (
    <>
      <div inert={deleting} className={`${SPREAD} ${gap}`}>
        <div className={`${PLATE_VIEW} ${platePad}`}>
          <div className="flex w-full justify-center">
            <span className={`${COVER} ${coverMax} max-[760px]:max-w-[220px]`}>
              {/* Plain img: covers are already optimized WebP served by our own route. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={book.coverUrl} width={book.coverWidth} height={book.coverHeight} alt={`Cover of ${book.title}`} className="block h-auto w-full" />
            </span>
          </div>
          <div className="flex items-center gap-s3 font-sans text-label font-semibold uppercase tracking-[0.2em] text-muted">
            <svg width="48" height="48" viewBox="0 0 64 64" aria-hidden="true" focusable="false" className="flex-none">
              <SealShapes />
            </svg>
            <span>Ex libris</span>
          </div>
        </div>

        <article className={BOOKPLATE}>
          <p className="auth-kicker mb-s4">Ex libris</p>
          <H id={titleId} className="font-serif text-title max-[760px]:text-title-sm [overflow-wrap:anywhere]">
            {book.title}
          </H>
          {book.authors.length > 0 && <p className="mt-s3 font-serif text-hero italic text-muted">{authorLine(book.authors)}</p>}
          <div aria-hidden="true" className="mt-s5 mb-s2 flex items-center gap-s3 text-meta text-muted before:h-px before:flex-1 before:bg-muted before:content-[''] after:h-px after:flex-1 after:bg-muted after:content-['']">
            ◆
          </div>
          <dl>
            <Fact label="Status">
              <StatusForm bookId={book.id} status={book.status} />
            </Fact>
            <Fact label="Format">{FORMAT_LABEL[book.format]}</Fact>
            <Fact label="Registered">
              <time dateTime={book.createdAt.toISOString().slice(0, 10)}>{fmtDate(book.createdAt)}</time>
            </Fact>
          </dl>
          <div className="mt-s3 flex flex-wrap items-center justify-between gap-s4 border-t border-muted pt-s5 max-[760px]:[&>a:first-child]:flex-1">
            <Link href={`${base}?edit=1`} prefetch={false} className="btn-ghost gap-s2">
              <svg {...ICON}>
                <path d="M3 13l.7-3.2L11 2.5a1.4 1.4 0 0 1 2 0l.5.5a1.4 1.4 0 0 1 0 2L6.2 12.3z" />
                <path d="M9.6 4l2.4 2.4" />
              </svg>
              Edit
            </Link>
            <Link href={`${base}?delete=1`} prefetch={false} className="btn-quiet">
              <svg {...ICON}>
                <path d="M2.5 4.5h11M6 4.5V3a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5M4 4.5l.6 8.4a1 1 0 0 0 1 .9h4.8a1 1 0 0 0 1-.9l.6-8.4M6.7 7v4M9.3 7v4" />
              </svg>
              Delete book
            </Link>
          </div>
        </article>
      </div>
      {deleting && <DeleteConfirm book={book} cancelHref={base} modal={modal} />}
    </>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] items-center gap-s4 border-t border-line py-s4 first:border-t-0 max-[760px]:grid-cols-1 max-[760px]:gap-s2">
      <dt className="font-sans text-label font-semibold uppercase tracking-[0.16em] text-muted">{label}</dt>
      <dd className="flex flex-wrap items-center gap-s4 font-serif text-hero">{children}</dd>
    </div>
  );
}
