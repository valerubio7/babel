import { BookDetailLoader } from "./BookDetailLoader";

export const instant = false; // per-request session and search params

/** The full page of a book: a direct load, a reload or a shared link. From the library the same URL opens as a window (`../@modal/(.)[bookId]`). */
export default async function BookPage({ params, searchParams }: PageProps<"/library/[bookId]">) {
  const { bookId } = await params;
  return <BookDetailLoader bookId={bookId} searchParams={searchParams} modal={false} />;
}
