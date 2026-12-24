import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { isCoverId, OpenLibraryError, QueryError, searchEditions, type EditionCandidate } from "@/lib/openlibrary";
import { SEARCH_LIMITED_HEADER } from "@/lib/rate-limit";
import { BookDetail, type EditionSearch } from "@/features/books/components/BookDetail";
import { BookModal } from "@/features/books/components/BookModal";
import { getBook, listAuthorNames } from "@/features/books/queries";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const TITLE_ID = "book-title";

class LimitError extends Error {}

/**
 * The floating book window (opened by a click in the library, and by a direct load over it): the session, the owner-scoped book (missing, malformed or someone else's → 404),
 * the view the URL asks for (`?edit=1`, `&q=` search, `&coverId=` pick, `?delete=1`), and the dialog around it.
 */
export async function BookDetailLoader({
  bookId,
  searchParams,
}: {
  bookId: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireSession(); // layouts don't re-render on client navigation
  const [book, authorNames] = await Promise.all([getBook(session.user.id, bookId), listAuthorNames(session.user.id)]);
  if (!book) notFound();

  const params = await searchParams;
  const edit = first(params.edit) === "1";
  const deleting = !edit && first(params.delete) === "1";
  const pick = first(params.coverId);
  const pickedCoverId = edit && pick !== undefined && /^[1-9]\d{0,15}$/.test(pick) && isCoverId(Number(pick)) ? Number(pick) : null; // anything else is ignored

  let search: EditionSearch | null = null;
  const q = first(params.q);
  if (edit && q !== undefined) {
    let candidates: EditionCandidate[] = [];
    let problem: string | null = null;
    try {
      if ((await headers()).get(SEARCH_LIMITED_HEADER) === "1") throw new LimitError(); // counted once per request in the proxy: Next renders this page twice
      candidates = await searchEditions(q);
    } catch (error) {
      if (error instanceof QueryError) problem = error.message;
      else if (error instanceof LimitError) problem = "Too many searches. Try again in a minute.";
      else if (error instanceof OpenLibraryError) problem = "Search is unavailable right now. Try again in a moment.";
      else throw error;
    }
    search = { q, candidates, problem };
  }

  const detail = <BookDetail book={book} titleId={TITLE_ID} edit={edit} deleting={deleting} search={search} pickedCoverId={pickedCoverId} authorNames={authorNames} />;
  return (
    <BookModal titleId={TITLE_ID} locked={deleting}>
      {detail}
    </BookModal>
  );
}
