import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import Form from "next/form";
import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { coverPreviewUrl, isCoverId, OpenLibraryError, QueryError, searchEditions, type EditionCandidate } from "@/lib/openlibrary";
import { SEARCH_LIMITED_HEADER } from "@/lib/rate-limit";
import { AddBookForm } from "@/features/books/components/AddBookForm";
import { BookModal } from "@/features/books/components/BookModal";
import { EditionCard } from "@/features/books/components/EditionCard";
import { listAuthorNames } from "@/features/books/queries";
import { AppHeader } from "../AppHeader";

class LimitError extends Error {}
const RELOAD_NOTE = "We couldn't reload this edition's details. Fill them in or search again.";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Shared by the full page and the floating window (like `BookDetailLoader`): the session, the search the URL asks for (`?q=`, `&pick=`, `?manual=1`),
 * and the layout around it (app header and back link, or the dialog).
 */
export async function NewBookLoader({ searchParams, modal }: { searchParams: Promise<Record<string, string | string[] | undefined>>; modal: boolean }) {
  const session = await requireSession(); // layouts don't re-render on client navigation
  const authorNames = await listAuthorNames(session.user.id);
  const params = await searchParams;
  const q = first(params.q);
  const pick = first(params.pick);
  const manual = first(params.manual) === "1";
  const limited = (await headers()).get(SEARCH_LIMITED_HEADER) === "1";
  const submissionToken = randomUUID(); // one per render of the form; a re-render after an error keeps the one that was posted

  let candidates: EditionCandidate[] = [];
  let problem: string | null = null;
  if (q !== undefined && !manual) {
    try {
      if (limited) throw new LimitError(); // counted once per request in the proxy: Next renders this page twice
      candidates = await searchEditions(q);
    } catch (error) {
      if (error instanceof QueryError) problem = error.message;
      else if (error instanceof LimitError) problem = "Too many searches. Try again in a minute.";
      else if (error instanceof OpenLibraryError) problem = "Search is unavailable right now. Try again in a moment.";
      else throw error;
    }
  }
  let picked = candidates.find((c) => String(c.coverId) === pick);
  // The search failed (or was limited) or no longer lists the pick: keep the form, built from the cover id alone, instead of losing it.
  const pickId = pick !== undefined && /^[1-9]\d{0,15}$/.test(pick) && isCoverId(Number(pick)) ? Number(pick) : null; // anything else is ignored
  const reloadFailed = !manual && !picked && pickId !== null;
  if (reloadFailed) picked = { coverId: pickId, title: "", authors: [], coverPreviewUrl: coverPreviewUrl(pickId) };
  const manualHref = `/library/new?${new URLSearchParams(q === undefined ? { manual: "1" } : { q, manual: "1" })}`;
  const isIsbn = /^(?:\d{13}|\d{9}[\dX])$/.test((q ?? "").replace(/[\s-]/g, "").toUpperCase()); // same rule as the search
  const backHref = q?.trim() ? `/library/new?${new URLSearchParams({ q })}` : "/library/new";
  const changeHref = `/library/new?${new URLSearchParams({ q: q ?? "" })}`;
  const manualLink = (
    <Link href={manualHref} prefetch={false} className="auth-link">
      Can&apos;t find it? Add it manually
    </Link>
  );
  // The window only exists with JS: next/form keeps the search soft (inside the window). The page keeps a plain GET form, which also works without JS.
  const SearchForm = modal ? Form : "form";
  const method = modal ? {} : { method: "get" };
  const searching = !manual && !picked;

  const card = (
    <div className={modal ? undefined : "rounded-band border border-line bg-surface p-s6 max-[760px]:border-0 max-[760px]:bg-transparent max-[760px]:p-0"}>
      {manual && (
        <section aria-label="Add a book manually">
          <AddBookForm initialTitle={isIsbn ? "" : (q ?? "").trim()} backHref={backHref} submissionToken={submissionToken} authorNames={authorNames} />
        </section>
      )}

      {!manual && picked && (
        <section aria-label="Selected edition">
          <AddBookForm key={picked.coverId} candidate={picked} changeHref={changeHref} submissionToken={submissionToken} authorNames={authorNames} note={reloadFailed ? RELOAD_NOTE : undefined} />
        </section>
      )}

      {searching && (
        <>
          <h1 id="add-title" className={`font-serif max-[760px]:text-title-sm ${q === undefined ? "text-title" : "text-title-sm"}`}>Add a book</h1>
          {q === undefined && <p className="mt-s2 text-body text-muted">Type a title or an ISBN to find editions with their covers.</p>}

          <SearchForm action="/library/new" {...method} role="search" className="mt-s5">
            <label htmlFor="q" className="field-label">
              Search by title or ISBN
            </label>
            <div className="flex gap-s2 max-[480px]:flex-col">
              <input
                id="q"
                name="q"
                type="search"
                autoComplete="off"
                defaultValue={q ?? ""}
                aria-describedby={problem ? "search-problem" : undefined}
                aria-invalid={problem ? true : undefined}
                className="field-input min-w-0 flex-1"
              />
              <button type="submit" className="btn-primary">
                Search
              </button>
            </div>
            {problem && (
              <p id="search-problem" className="mt-s2 font-sans text-meta font-semibold text-ink">
                {problem}
              </p>
            )}
          </SearchForm>

          {q !== undefined && !problem && candidates.length === 0 && (
            <div className="mt-s6">
              <p className="font-serif text-empty">No editions with a cover found for “{q.trim()}”.</p>
              <p className="mt-s2 text-body text-muted">Try another spelling or the ISBN, or add the book yourself with a cover image from your computer.</p>
            </div>
          )}

          {candidates.length > 0 && (
            <section aria-label="Editions found" className="mt-s6">
              <h2 className="font-serif text-section">
                {candidates.length} {candidates.length === 1 ? "edition" : "editions"} for “{q!.trim()}”
              </h2>
              <p className="mt-s1 font-sans text-meta text-muted">Choose the one that matches your copy.</p>
              <ul className="mt-s4 list-none border-b border-line">
                {candidates.map((c) => (
                  <li key={c.coverId}>
                    <EditionCard candidate={c} href={`/library/new?${new URLSearchParams({ q: q!, pick: String(c.coverId) })}`} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className={candidates.length > 0 ? "mt-s4" : "mt-s6 border-t border-line pt-s2"}>{manualLink}</div>
        </>
      )}
    </div>
  );
  if (modal) {
    return (
      <BookModal titleId={searching ? "add-title" : "edit-title"} label="Add book" locked={false}>
        {card}
      </BookModal>
    );
  }
  return (
    <div className="relative" data-book-page>
      <AppHeader />
      <main className="px-s8 pb-s8 pt-s5 max-[760px]:px-s5 max-[760px]:pt-s3">
        <div className="mx-auto max-w-[880px]">
          <Link href="/library" className="inline-flex min-h-11 items-center font-sans text-meta text-muted hover:text-ink">
            ← Your library
          </Link>
          <div className="mt-s3 max-[760px]:mt-0">{card}</div>
        </div>
      </main>
    </div>
  );
}
