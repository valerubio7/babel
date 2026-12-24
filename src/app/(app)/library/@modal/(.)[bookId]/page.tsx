import { bookIdSchema } from "@/features/books/book-schema";
import { BookDetailLoader } from "../../[bookId]/BookDetailLoader";

export const instant = false; // per-request session and search params

/** /library/<id> from inside the library: the book as a floating window over it. A reload or direct link gets `../../[bookId]/page.tsx` instead. */
export default async function BookWindow({ params, searchParams }: PageProps<"/library/[bookId]">) {
  const { bookId } = await params;
  if (!bookIdSchema.safeParse(bookId).success) return null; // not a uuid: no window
  return <BookDetailLoader bookId={bookId} searchParams={searchParams} modal />;
}
