import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { author, book, bookAuthor } from "@/db/schema";

/**
 * Every book of the user, newest first, with its authors in position order. `userId` comes from
 * requireSession() at the call site, never from input. Filters (status, format, search) are left to the
 * page: with ~hundreds of books the whole list is cheap, and the grid needs it all client-side for the
 * live count and animated re-layout.
 */
export async function listBooks(userId: string) {
  // One query: the left join repeats each book once per author, folded below.
  const rows = await db
    .select({
      id: book.id,
      title: book.title,
      status: book.status,
      format: book.format,
      createdAt: book.createdAt,
      coverKey: book.coverKey,
      coverWidth: book.coverWidth,
      coverHeight: book.coverHeight,
      authorName: author.name,
    })
    .from(book)
    .leftJoin(bookAuthor, eq(bookAuthor.bookId, book.id))
    .leftJoin(author, eq(author.id, bookAuthor.authorId))
    .where(eq(book.userId, userId))
    .orderBy(desc(book.createdAt), asc(book.id), asc(bookAuthor.position));

  const books = new Map<string, Omit<(typeof rows)[number], "authorName" | "coverKey"> & { authors: string[]; coverUrl: string }>();
  for (const { authorName, coverKey, ...rest } of rows) {
    const entry = books.get(rest.id) ?? { ...rest, authors: [], coverUrl: `/covers/${coverKey}` };
    if (authorName) entry.authors.push(authorName);
    books.set(rest.id, entry);
  }
  return [...books.values()];
}
