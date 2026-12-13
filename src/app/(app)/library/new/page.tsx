import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { OpenLibraryError, QueryError, searchEditions, type EditionCandidate } from "@/lib/openlibrary";
import { AddBookForm } from "@/features/books/components/AddBookForm";
import { EditionCard } from "@/features/books/components/EditionCard";
import { AppHeader } from "../AppHeader";

export const instant = false; // per-request session and search params

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function NewBookPage({ searchParams }: PageProps<"/library/new">) {
  await requireSession(); // layouts don't re-render on client navigation
  const params = await searchParams;
  const q = first(params.q);
  const pick = first(params.pick);
  const manual = first(params.manual) === "1";

  let candidates: EditionCandidate[] = [];
  let problem: string | null = null;
  if (q !== undefined && !manual) {
    try {
      candidates = await searchEditions(q);
    } catch (error) {
      if (error instanceof QueryError) problem = error.message;
      else if (error instanceof OpenLibraryError) problem = "Search is unavailable right now. Try again in a moment.";
      else throw error;
    }
  }
  const picked = candidates.find((c) => String(c.coverId) === pick); // an unknown pick is ignored
  const manualHref = `/library/new?${new URLSearchParams(q === undefined ? { manual: "1" } : { q, manual: "1" })}`;
  const isIsbn = /^(?:\d{13}|\d{9}[\dX])$/.test((q ?? "").replace(/[\s-]/g, "").toUpperCase()); // same rule as the search
  const backHref = q?.trim() ? `/library/new?${new URLSearchParams({ q })}` : "/library/new";
  const changeHref = `/library/new?${new URLSearchParams({ q: q ?? "" })}`;
  const manualLink = (
    <Link href={manualHref} prefetch={false} className="auth-link">
      Can&apos;t find it? Add it manually
    </Link>
  );
  const searching = !manual && !picked;

  return (
    <>
      <AppHeader />
      <main className="px-s8 pb-s8 pt-s5 max-[760px]:px-s5 max-[760px]:pt-s3">
        <div className="mx-auto max-w-[880px]">
          <Link href="/library" className="inline-flex min-h-11 items-center font-sans text-meta text-muted hover:text-ink">
            ← Your library
          </Link>
          <div className="mt-s3 rounded-band border border-line bg-surface p-s7 max-[760px]:mt-0 max-[760px]:border-0 max-[760px]:bg-transparent max-[760px]:p-0">
            {manual && (
              <section aria-label="Add a book manually">
                <AddBookForm initialTitle={isIsbn ? "" : (q ?? "").trim()} backHref={backHref} />
              </section>
            )}

            {!manual && picked && (
              <section aria-label="Selected edition">
                <AddBookForm key={picked.coverId} candidate={picked} changeHref={changeHref} />
              </section>
            )}

            {searching && (
              <>
                <h1 className={`font-serif max-[760px]:text-title-sm ${q === undefined ? "text-title" : "text-title-sm"}`}>Add a book</h1>
                {q === undefined && <p className="mt-s2 text-body text-muted">Type a title or an ISBN to find editions with their covers.</p>}

                <form method="get" action="/library/new" role="search" className="mt-s5">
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
                </form>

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
                          <EditionCard candidate={c} q={q!} />
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <div className={candidates.length > 0 ? "mt-s4" : "mt-s6 border-t border-line pt-s2"}>{manualLink}</div>
              </>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
