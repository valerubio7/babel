import { BookDetailLoader } from "../../[bookId]/BookDetailLoader";

export const instant = false; // per-request session and search params

/** /library/<id> as a document (direct load, reload, new tab): the book window over the library the children slot renders; a missing or foreign id is a 404. From inside the library `../(.)[bookId]/page.tsx` answers instead. */
export default async function BookWindow({ params, searchParams }: PageProps<"/library/[bookId]">) {
  const { bookId } = await params;
  return <BookDetailLoader bookId={bookId} searchParams={searchParams} />;
}
