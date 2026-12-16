"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { author, book, bookAuthor } from "@/db/schema";
import { errorSummary, requireSession } from "@/lib/auth";
import { processCover, processUpload, saveCover } from "@/lib/covers";
import { fetchCover, OpenLibraryError } from "@/lib/openlibrary";
import { overLimit, SAVE_LIMIT } from "@/lib/rate-limit";
import { deleteFile } from "@/lib/storage";
import { bookIdSchema, bookSchema, coverIdSchema } from "./book-schema";

export type CreateBookState = {
  /** Field messages, keyed by form field name (`authors` is the repeated `author` input). */
  errors?: Partial<Record<"coverId" | "cover" | "title" | "authors" | "status" | "format", string[]>>;
  /** Whole-form message (cover download, database). */
  error?: string;
  /** What was submitted, so the form re-renders with the user's values. */
  values?: { coverId: string; title: string; authors: string[]; status: string; format: string; uploaded: boolean; submissionToken: string };
};

const SAVE_LIMIT_ERROR = "You're adding books too fast. Try again in a minute.";
const TOKEN_INDEX = "book_user_id_submission_token_idx";
const TOKEN = /^[0-9a-f-]{36}$/; // a random UUID made when the form was rendered
const COVER_ERROR = "We couldn't get that cover. Try another edition.";
const MAX_UPLOAD = 5 * 1024 * 1024;
const NEITHER_ERROR = "Choose an edition or upload a cover image.";
const SIZE_ERROR = "That image is larger than 5 MB.";
const FORMAT_ERROR = "That file isn't a supported image (JPEG, PNG, WebP, AVIF or GIF).";
const SAVE_ERROR = "We couldn't save the book. Try again.";
const NOT_FOUND = { error: "Book not found.", notFound: true } as const;

/** Result of `updateStatus`, `updateBook` (form errors as in createBook) and `deleteBook`. */
export type BookActionState = CreateBookState & { message?: string; notFound?: true };

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

/** Reads and validates the fields shared by createBook and updateBook. Returns the form errors to show, or the clean input; the cover is `uploadBytes`, else `coverId`, else neither (an error only when `requireCover`). */
async function readInput(formData: FormData, requireCover: boolean) {
  const raw = {
    title: formData.get("title"),
    authors: formData.getAll("author"),
    status: formData.get("status"),
    format: formData.get("format"),
  };
  const upload = formData.get("cover");
  const bytes = upload instanceof File ? new Uint8Array(await upload.arrayBuffer()) : null; // the size is measured on the bytes, not on `file.size`
  const hasUpload = !!bytes?.byteLength; // an empty file input is "no file"
  const values = {
    coverId: str(formData.get("coverId")),
    title: str(raw.title),
    authors: raw.authors.map(str),
    status: str(raw.status),
    format: str(raw.format),
    uploaded: hasUpload,
    submissionToken: TOKEN.test(str(formData.get("submissionToken"))) ? str(formData.get("submissionToken")) : "", // kept on a re-render, so a corrected resubmit still counts as the same submission
  };

  const parsed = bookSchema.safeParse(raw);
  const noCover = !hasUpload && !values.coverId;
  const coverId = hasUpload || noCover ? null : coverIdSchema.safeParse(values.coverId);
  if (!parsed.success || coverId?.success === false || (noCover && requireCover)) {
    const errors: NonNullable<CreateBookState["errors"]> = {};
    for (const issue of parsed.error?.issues ?? []) (errors[issue.path[0] as "title"] ??= []).push(issue.message);
    if (coverId?.error) errors.coverId = coverId.error.issues.map((i) => i.message);
    if (noCover && requireCover) errors.cover = [NEITHER_ERROR];
    return { state: { errors, values } satisfies CreateBookState };
  }
  return { input: parsed.data, values, uploadBytes: hasUpload ? bytes : null, coverId: coverId?.data ?? null };
}

/** The processed cover from the upload or from Open Library, or the state to return when it cannot be had. */
async function obtainCover(uploadBytes: Uint8Array | null, coverId: number | null, values: NonNullable<CreateBookState["values"]>) {
  let cover: Awaited<ReturnType<typeof processCover>>;
  if (uploadBytes) {
    if (uploadBytes.byteLength > MAX_UPLOAD) return { state: { errors: { cover: [SIZE_ERROR] }, values } satisfies CreateBookState };
    try {
      cover = await processUpload(uploadBytes);
    } catch (error) {
      console.error("Upload decode failed:", errorSummary(error));
      return { state: { errors: { cover: [FORMAT_ERROR] }, values } satisfies CreateBookState };
    }
  } else {
    let original: Uint8Array;
    try {
      original = await fetchCover(coverId!);
    } catch (error) {
      console.error("Cover download failed:", error instanceof OpenLibraryError ? error.message : errorSummary(error)); // the message names status/host only
      return { state: { error: COVER_ERROR, values } satisfies CreateBookState };
    }
    try {
      cover = await processCover(original);
    } catch (error) {
      console.error("Cover decode failed:", errorSummary(error));
      return { state: { error: COVER_ERROR, values } satisfies CreateBookState };
    }
  }
  return { cover };
}

/** Upserts the user's authors (existing ones are reused) and links them to the book in order. */
async function linkAuthors(tx: Tx, userId: string, bookId: string, names: string[]) {
  const authors = await tx
    .insert(author)
    .values(names.map((name) => ({ userId, name })))
    .onConflictDoUpdate({ target: [author.userId, author.name], set: { name: author.name } }) // no-op update so RETURNING gives existing rows too
    .returning();
  const idOf = new Map(authors.map((a) => [a.name, a.id]));
  await tx.insert(bookAuthor).values(names.map((name, position) => ({ bookId, authorId: idOf.get(name)!, position })));
}

/** The user's book (owner check: `where id = ? and user_id = ?`), or undefined when malformed, missing or someone else's. */
async function ownBook(userId: string, id: FormDataEntryValue | null) {
  const bookId = bookIdSchema.safeParse(id);
  if (!bookId.success) return undefined;
  return (await db.select({ id: book.id, coverKey: book.coverKey }).from(book).where(and(eq(book.id, bookId.data), eq(book.userId, userId))).limit(1))[0];
}

/** Deletes a stored cover that is no longer referenced; a failure only logs (the row/file state is already final). */
async function dropCover(coverKey: string, what: string) {
  await deleteFile(coverKey.split("/")).catch((error) => console.error(`${what} failed:`, errorSummary(error)));
}

export async function createBook(_prev: CreateBookState, formData: FormData): Promise<CreateBookState> {
  const { user } = await requireSession(); // the owner always comes from the session, never from the form
  const read = await readInput(formData, true);
  if (read.state) return read.state;
  const { input, values, uploadBytes, coverId } = read;

  // Idempotent create: a token already used by this user means the first submission stands. Validation errors above never reach here, so they don't consume it.
  const token = values.submissionToken || null;
  let duplicate = false;
  let limited = false;
  try {
    duplicate = !!token && (await db.select({ id: book.id }).from(book).where(and(eq(book.userId, user.id), eq(book.submissionToken, token))).limit(1)).length > 0;
    limited = !duplicate && (await overLimit(SAVE_LIMIT, user.id));
  } catch (error) {
    console.error("Save pre-check failed:", errorSummary(error)); // never the error itself: it carries the query and its params
    return { error: SAVE_ERROR, values };
  }
  if (duplicate) redirect("/library");
  if (limited) return { error: SAVE_LIMIT_ERROR, values };

  const got = await obtainCover(uploadBytes, coverId, values);
  if (got.state) return got.state;
  const { cover } = got;

  const bookId = randomUUID();
  let coverKey: string;
  try {
    coverKey = await saveCover(user.id, bookId, cover.bytes);
  } catch (error) {
    console.error("Saving the cover failed:", errorSummary(error));
    return { error: SAVE_ERROR, values };
  }

  try {
    await db.transaction(async (tx) => {
      await tx.insert(book).values({
        id: bookId,
        userId: user.id,
        title: input.title,
        status: input.status,
        format: input.format,
        coverKey,
        coverWidth: cover.width,
        coverHeight: cover.height,
        submissionToken: token,
      });
      await linkAuthors(tx, user.id, bookId, input.authors);
    });
  } catch (error) {
    const cause = (error as { cause?: { code?: string; constraint_name?: string } }).cause;
    const duplicate = cause?.code === "23505" && cause.constraint_name === TOKEN_INDEX; // a concurrent post with the same token won
    if (!duplicate) console.error("Saving the book failed:", errorSummary(error));
    await deleteFile(coverKey.split("/")).catch(() => {}); // no orphan file
    if (duplicate) redirect("/library");
    return { error: SAVE_ERROR, values };
  }
  redirect("/library");
}

/**
 * Status change from a form (`bookId`, `status`): works without JS as a plain form post and with `useActionState`.
 * Returns `{ message: "Saved: Finished" }`, `{ error }` for an invalid status, or `NOT_FOUND` (nothing written).
 */
export async function updateStatus(_prev: BookActionState, formData: FormData): Promise<BookActionState> {
  const { user } = await requireSession();
  const bookId = bookIdSchema.safeParse(formData.get("bookId"));
  const status = bookSchema.shape.status.safeParse(formData.get("status"));
  if (!status.success) return { error: status.error.issues[0].message };
  if (!bookId.success) return NOT_FOUND;
  try {
    const updated = await db
      .update(book)
      .set({ status: status.data, updatedAt: new Date() })
      .where(and(eq(book.id, bookId.data), eq(book.userId, user.id)))
      .returning({ id: book.id });
    if (!updated.length) return NOT_FOUND;
  } catch (error) {
    console.error("Updating the status failed:", errorSummary(error));
    return { error: SAVE_ERROR };
  }
  return { message: `Saved: ${status.data[0].toUpperCase()}${status.data.slice(1)}` };
}

/**
 * Edit from a form: `bookId`, then the same fields as createBook. A non-empty `cover` file wins, else a `coverId`, else the current cover stays.
 * The new file (a unique key) is written first; one transaction locks the row (`FOR UPDATE`, which fixes the old key), updates it and replaces its authors; the old file is deleted after the commit.
 * Authors no longer used by any book of the user are kept (harmless rows, `listBooks` reads through book_author).
 */
export async function updateBook(_prev: BookActionState, formData: FormData): Promise<BookActionState> {
  const { user } = await requireSession();
  const read = await readInput(formData, false);
  if (read.state) return read.state;
  const { input, values, uploadBytes, coverId } = read;

  let current: Awaited<ReturnType<typeof ownBook>>;
  let limited = false;
  const changesCover = !!uploadBytes || coverId !== null;
  try {
    current = await ownBook(user.id, formData.get("bookId"));
    limited = !!current && changesCover && (await overLimit(SAVE_LIMIT, user.id)); // only a cover change downloads/decodes
  } catch (error) {
    console.error("Save pre-check failed:", errorSummary(error));
    return { error: SAVE_ERROR, values };
  }
  if (!current) return { ...NOT_FOUND, values };
  if (limited) return { error: SAVE_LIMIT_ERROR, values };

  let cover: Awaited<ReturnType<typeof processCover>> | undefined;
  let newKey: string | undefined;
  if (changesCover) {
    const got = await obtainCover(uploadBytes, coverId, values);
    if (got.state) return got.state;
    cover = got.cover;
    try {
      newKey = await saveCover(user.id, current.id, cover.bytes);
    } catch (error) {
      console.error("Saving the cover failed:", errorSummary(error));
      return { error: SAVE_ERROR, values };
    }
  }

  let oldKey: string | undefined;
  try {
    await db.transaction(async (tx) => {
      // The row lock makes the key read here the one this commit replaces: concurrent edits and deletes of the book queue behind it.
      const [locked] = await tx.select({ coverKey: book.coverKey }).from(book).where(and(eq(book.id, current.id), eq(book.userId, user.id))).for("update");
      if (!locked) throw new BookGone();
      oldKey = locked.coverKey;
      await tx
        .update(book)
        .set({ title: input.title, status: input.status, format: input.format, updatedAt: new Date(), ...(cover && { coverKey: newKey, coverWidth: cover.width, coverHeight: cover.height }) })
        .where(eq(book.id, current.id));
      await tx.delete(bookAuthor).where(eq(bookAuthor.bookId, current.id));
      await linkAuthors(tx, user.id, current.id, input.authors);
      await pruneAuthors(tx, user.id);
    });
  } catch (error) {
    const gone = error instanceof BookGone; // deleted by another request meanwhile
    if (!gone) console.error("Saving the book failed:", errorSummary(error));
    if (newKey) await deleteFile(newKey.split("/")).catch(() => {}); // no orphan file; the current one stays
    return gone ? { ...NOT_FOUND, values } : { error: SAVE_ERROR, values };
  }
  if (newKey) await dropCover(oldKey!, "Deleting the old cover"); // keys are unique per save, so this never touches the new file
  redirect(`/library/${current.id}`);
}

class BookGone extends Error {}

/** Removes the user's authors that no book of theirs references any more, so edits and deletes cannot grow the author table without bound. */
async function pruneAuthors(tx: Tx, userId: string) {
  await tx.execute(sql`DELETE FROM author WHERE user_id = ${userId} AND NOT EXISTS (SELECT 1 FROM book_author WHERE book_author.author_id = author.id)`);
}

/** Delete from a form (`bookId`): the row (book_author cascades) and, in the same transaction, the user's authors no book references any more; then its cover file after the commit. Unknown or another user's book → `NOT_FOUND`, nothing deleted. */
export async function deleteBook(_prev: BookActionState, formData: FormData): Promise<BookActionState> {
  const { user } = await requireSession();
  const bookId = bookIdSchema.safeParse(formData.get("bookId"));
  if (!bookId.success) return NOT_FOUND;
  let deleted: { coverKey: string }[];
  try {
    deleted = await db.transaction(async (tx) => {
      const rows = await tx.delete(book).where(and(eq(book.id, bookId.data), eq(book.userId, user.id))).returning({ coverKey: book.coverKey });
      if (rows.length) await pruneAuthors(tx, user.id);
      return rows;
    });
  } catch (error) {
    console.error("Deleting the book failed:", errorSummary(error));
    return { error: "We couldn't delete the book. Try again." };
  }
  if (!deleted.length) return NOT_FOUND;
  await dropCover(deleted[0].coverKey, "Deleting the cover");
  redirect("/library");
}
