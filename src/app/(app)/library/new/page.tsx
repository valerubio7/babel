import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { OpenLibraryError, QueryError, searchEditions, type EditionCandidate } from "@/lib/openlibrary";
import { AddBookForm } from "@/features/books/components/AddBookForm";
import { CoverPreview, EditionCard } from "@/features/books/components/EditionCard";
import { AppHeader } from "../AppHeader";

export const instant = false; // per-request session and search params

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function NewBookPage({ searchParams }: PageProps<"/library/new">) {
  await requireSession(); // layouts don't re-render on client navigation
  const params = await searchParams;
  const q = first(params.q);
  const pick = first(params.pick);

  let candidates: EditionCandidate[] = [];
  let problem: string | null = null;
  if (q !== undefined) {
    try {
      candidates = await searchEditions(q);
    } catch (error) {
      if (error instanceof QueryError) problem = error.message;
      else if (error instanceof OpenLibraryError) problem = "Search is unavailable right now. Try again in a moment.";
      else throw error;
    }
  }
  const picked = candidates.find((c) => String(c.coverId) === pick); // an unknown pick is ignored

  return (
    <>
      <AppHeader />
      <main className="px-s8 pb-s8 pt-s6 max-[760px]:px-s5">
        <Link href="/library" className="inline-flex min-h-11 items-center text-meta text-muted hover:text-ink">
          ← Your library
        </Link>
        <h1 className="mb-s5 font-serif text-title-sm sm:text-title">Add a book</h1>

        <form method="get" action="/library/new" role="search" className="mb-s7 max-w-[640px]">
          <label htmlFor="q" className="mb-s2 block text-label uppercase tracking-[.12em] text-muted">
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
              className="min-h-11 min-w-0 flex-1 rounded-pill border border-line bg-surface px-s5 py-s3 placeholder:text-muted"
            />
            <button type="submit" className="min-h-11 cursor-pointer rounded-pill bg-ink px-s5 text-meta font-semibold text-paper hover:bg-ink-hover">
              Search
            </button>
          </div>
          {problem && (
            <p id="search-problem" className="mt-s2 text-meta text-ink">
              {problem}
            </p>
          )}
        </form>

        {q === undefined && <p className="text-body text-muted">Type a title or an ISBN to find editions with their covers.</p>}
        {q !== undefined && !problem && candidates.length === 0 && (
          <div className="py-s5">
            <p className="font-serif text-empty">No editions with a cover found for “{q.trim()}”.</p>
            <p className="mt-s2 text-body text-muted">Try another spelling or the ISBN. Uploading your own cover is coming later.</p>
          </div>
        )}

        {picked && (
          <section aria-label="Selected edition" className="mb-s8 grid grid-cols-[minmax(200px,280px)_minmax(0,560px)] gap-s7 max-[760px]:grid-cols-1 max-[760px]:gap-s5">
            <div className="max-[760px]:max-w-[200px]">
              <CoverPreview candidate={picked} eager />
            </div>
            <AddBookForm key={picked.coverId} candidate={picked} />
          </section>
        )}

        {candidates.length > 0 && (
          <section aria-label="Editions found">
            <h2 className="mb-s5 font-serif text-section-sm sm:text-section">{picked ? "Other editions" : "Choose an edition"}</h2>
            <ul className="grid list-none grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-[34px] gap-y-s6 max-[600px]:gap-x-[17px]">
              {candidates.map((c) => (
                <li key={c.coverId}>
                  <EditionCard candidate={c} q={q!} selected={c === picked} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
