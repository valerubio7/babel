"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { author, book, bookAuthor } from "@/db/schema";
import { errorSummary, requireSession } from "@/lib/auth";
import { processCover, processUpload, saveCover } from "@/lib/covers";
import { fetchCover, OpenLibraryError } from "@/lib/openlibrary";
import { overLimit, SAVE_LIMIT } from "@/lib/rate-limit";
import { deleteFile } from "@/lib/storage";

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
const hasNoNul = (s: string) => !s.includes("\0"); // Postgres text cannot hold NUL

// Form encoding: `title`, `status`, `format` once each; authors as repeated `author` fields (order kept);
// the cover is EITHER `coverId` (Open Library) OR an uploaded file in `cover`, which wins when it is not empty.
// Blank author inputs are dropped (an empty extra row is not an error); duplicates are dropped case-insensitively.
const coverIdSchema = z
  .string()
  .regex(/^[1-9]\d{0,15}$/, "Pick a cover.")
  .transform(Number)
  .refine(Number.isSafeInteger, "Pick a cover.");
const schema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a title.")
    .max(300, "The title can have at most 300 characters.")
    .refine(hasNoNul, "The title can't contain a null character."),
  authors: z
    .array(z.string().trim().max(200, "Each author can have at most 200 characters.").refine(hasNoNul, "Authors can't contain a null character."))
    .transform((names) => {
      const seen = new Set<string>();
      return names.filter((n) => n && !seen.has(n.toLowerCase()) && !!seen.add(n.toLowerCase()));
    })
    .pipe(z.array(z.string()).min(1, "Add at least one author.").max(10, "A book can have at most 10 authors.")),
  status: z.enum(["pending", "reading", "finished"], "Choose a status."),
  format: z.enum(["physical", "digital"], "Choose a format."),
});

export async function createBook(_prev: CreateBookState, formData: FormData): Promise<CreateBookState> {
  const { user } = await requireSession(); // the owner always comes from the session, never from the form
  const raw = {
    title: formData.get("title"),
    authors: formData.getAll("author"),
    status: formData.get("status"),
    format: formData.get("format"),
  };
  const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");
  const upload = formData.get("cover");
  const uploadBytes = upload instanceof File ? new Uint8Array(await upload.arrayBuffer()) : null; // the size is measured on the bytes, not on `file.size`
  const hasUpload = !!uploadBytes?.byteLength; // an empty file input is "no file"
  const values = {
    coverId: str(formData.get("coverId")),
    title: str(raw.title),
    authors: raw.authors.map(str),
    status: str(raw.status),
    format: str(raw.format),
    uploaded: hasUpload,
    submissionToken: TOKEN.test(str(formData.get("submissionToken"))) ? str(formData.get("submissionToken")) : "", // kept on a re-render, so a corrected resubmit still counts as the same submission
  };

  const parsed = schema.safeParse(raw);
  const noCover = !hasUpload && !values.coverId;
  const coverId = hasUpload || noCover ? null : coverIdSchema.safeParse(values.coverId);
  if (!parsed.success || coverId?.success === false || noCover) {
    const errors: NonNullable<CreateBookState["errors"]> = {};
    for (const issue of parsed.error?.issues ?? []) (errors[issue.path[0] as "title"] ??= []).push(issue.message);
    if (coverId?.error) errors.coverId = coverId.error.issues.map((i) => i.message);
    if (noCover) errors.cover = [NEITHER_ERROR];
    return { errors, values };
  }
  const input = parsed.data;

  // Idempotent create: a token already used by this user means the first submission stands. Validation errors above never reach here, so they don't consume it.
  const token = values.submissionToken || null;
  let duplicate = false;
  let limited = false;
  try {
    duplicate = !!token && (await db.select({ id: book.id }).from(book).where(and(eq(book.userId, user.id), eq(book.submissionToken, token))).limit(1)).length > 0;
    limited = !duplicate && (await overLimit(SAVE_LIMIT, user.id));
  } catch (error) {
    console.error("Save pre-check failed:", errorSummary(error)); // never the error itself: it carries the query and its params
    return { error: "We couldn't save the book. Try again.", values };
  }
  if (duplicate) redirect("/library");
  if (limited) return { error: SAVE_LIMIT_ERROR, values };

  let cover: Awaited<ReturnType<typeof processCover>>;
  if (hasUpload) {
    if (uploadBytes!.byteLength > MAX_UPLOAD) return { errors: { cover: [SIZE_ERROR] }, values };
    try {
      cover = await processUpload(uploadBytes!);
    } catch (error) {
      console.error("Upload decode failed:", errorSummary(error));
      return { errors: { cover: [FORMAT_ERROR] }, values };
    }
  } else {
    let original: Uint8Array;
    try {
      original = await fetchCover(coverId!.data!);
    } catch (error) {
      console.error("Cover download failed:", error instanceof OpenLibraryError ? error.message : errorSummary(error)); // the message names status/host only
      return { error: COVER_ERROR, values };
    }
    try {
      cover = await processCover(original);
    } catch (error) {
      console.error("Cover decode failed:", errorSummary(error));
      return { error: COVER_ERROR, values };
    }
  }

  const bookId = randomUUID();
  let coverKey: string;
  try {
    coverKey = await saveCover(user.id, bookId, cover.bytes);
  } catch (error) {
    console.error("Saving the cover failed:", errorSummary(error));
    return { error: "We couldn't save the book. Try again.", values };
  }

  try {
    await db.transaction(async (tx) => {
      const authors = await tx
        .insert(author)
        .values(input.authors.map((name) => ({ userId: user.id, name })))
        .onConflictDoUpdate({ target: [author.userId, author.name], set: { name: author.name } }) // no-op update so RETURNING gives existing rows too
        .returning();
      const idOf = new Map(authors.map((a) => [a.name, a.id]));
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
      await tx.insert(bookAuthor).values(input.authors.map((name, position) => ({ bookId, authorId: idOf.get(name)!, position })));
    });
  } catch (error) {
    const cause = (error as { cause?: { code?: string; constraint_name?: string } }).cause;
    const duplicate = cause?.code === "23505" && cause.constraint_name === TOKEN_INDEX; // a concurrent post with the same token won
    if (!duplicate) console.error("Saving the book failed:", errorSummary(error));
    await deleteFile(coverKey.split("/")).catch(() => {}); // no orphan file
    if (duplicate) redirect("/library");
    return { error: "We couldn't save the book. Try again.", values };
  }
  redirect("/library");
}
