import { bookIdSchema } from "@/features/books/book-schema";
import BookWindow from "../[bookId]/page";

export const instant = false; // per-request session and search params

/** /library/<id> from inside the library (a soft navigation): the same window, over the library that stays mounted. */
export default async function InterceptedBookWindow(props: PageProps<"/library/[bookId]">) {
  const { bookId } = await props.params;
  if (!bookIdSchema.safeParse(bookId).success) return null; // not a uuid: no window
  return <BookWindow {...props} />;
}
