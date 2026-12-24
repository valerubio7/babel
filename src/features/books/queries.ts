import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { author, book, bookAuthor } from "@/db/schema";
import { bookIdSchema } from "./book-schema";

const columns = {
  id: book.id,
  title: book.title,
  status: book.status,
  format: book.format,
  createdAt: book.createdAt,
  coverKey: book.coverKey,
  coverWidth: book.coverWidth,
  coverHeight: book.coverHeight,
  authorName: author.name,
};

/** The left join repeats each book once per author (in position order); folds the rows into one entry per book. */
function fold(rows: Row[]) {
  const books = new Map<string, Omit<Row, "authorName" | "coverKey"> & { authors: string[]; coverUrl: string }>();
  for (const { authorName, coverKey, ...rest } of rows) {
    const entry = books.get(rest.id) ?? { ...rest, authors: [], coverUrl: `/covers/${coverKey}` };
    if (authorName) entry.authors.push(authorName);
    books.set(rest.id, entry);
  }
  return [...books.values()];
}
type Row = {
  id: string;
  title: string;
  status: "pending" | "reading" | "finished";
  format: "physical" | "digital";
  createdAt: Date;
  coverKey: string;
  coverWidth: number;
  coverHeight: number;
  authorName: string | null;
};

/**
 * Every book of the user, newest first, with its authors in position order. `userId` comes from
 * requireSession() at the call site, never from input. Filters (status, format, search) are left to the
 * page: with ~hundreds of books the whole list is cheap, and the grid needs it all client-side for the
 * live count and animated re-layout.
 */
export async function listBooks(userId: string) {
  const rows = await db
    .select(columns)
    .from(book)
    .leftJoin(bookAuthor, eq(bookAuthor.bookId, book.id))
    .leftJoin(author, eq(author.id, bookAuthor.authorId))
    .where(eq(book.userId, userId))
    .orderBy(desc(book.createdAt), asc(book.id), asc(bookAuthor.position));
  return fold(rows);
}

/** One book of the user, or null when the id is malformed, missing or someone else's (indistinguishable on purpose: the page 404s). */
export async function getBook(userId: string, bookId: string) {
  if (!bookIdSchema.safeParse(bookId).success) return null;
  const rows = await db
    .select(columns)
    .from(book)
    .leftJoin(bookAuthor, eq(bookAuthor.bookId, book.id))
    .leftJoin(author, eq(author.id, bookAuthor.authorId))
    .where(and(eq(book.id, bookId), eq(book.userId, userId)))
    .orderBy(asc(bookAuthor.position));
  return fold(rows)[0] ?? null;
}

/** The user's author names, A–Z, for the suggestions in the add/edit forms. `userId` comes from requireSession() at the call site, never from input. */
export async function listAuthorNames(userId: string) {
  const rows = await db.select({ name: author.name }).from(author).where(eq(author.userId, userId)).orderBy(asc(author.name));
  return rows.map((r) => r.name);
}
