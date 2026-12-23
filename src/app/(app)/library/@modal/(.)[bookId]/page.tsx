import { bookIdSchema } from "@/features/books/book-schema";
import { Reload } from "@/features/books/components/Reload";
import { BookDetailLoader } from "../../[bookId]/BookDetailLoader";

export const instant = false; // per-request session and search params

/** /library/<id> from inside the library: the book as a floating window over it. A reload or direct link gets `../../[bookId]/page.tsx` instead. */
export default async function BookWindow({ params, searchParams }: PageProps<"/library/[bookId]">) {
  const { bookId } = await params;
  // Not a uuid: no window. "new" gets here on a soft navigation to /library/new (the rewrite does not tell it apart; the param arrives as "new" or "(.)new"): load it as a document instead.
  if (!bookIdSchema.safeParse(bookId).success) return /^(?:\(\.\))?new$/.test(bookId) ? <Reload /> : null;
  return <BookDetailLoader bookId={bookId} searchParams={searchParams} modal />;
}
