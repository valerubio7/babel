"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { author, book, bookAuthor } from "@/db/schema";
import { errorSummary, requireSession } from "@/lib/auth";
import { processCover, saveCover } from "@/lib/covers";
import { fetchCover } from "@/lib/openlibrary";
import { deleteFile } from "@/lib/storage";

export type CreateBookState = {
  /** Field messages, keyed by form field name (`authors` is the repeated `author` input). */
  errors?: Partial<Record<"coverId" | "title" | "authors" | "status" | "format", string[]>>;
  /** Whole-form message (cover download, database). */
  error?: string;
  /** What was submitted, so the form re-renders with the user's values. */
  values?: { coverId: string; title: string; authors: string[]; status: string; format: string };
};

const COVER_ERROR = "We couldn't get that cover. Try another edition.";

// Form encoding: `coverId`, `title`, `status`, `format` once each; authors as repeated `author` fields (order kept).
// Blank author inputs are dropped (an empty extra row is not an error); duplicates are dropped case-insensitively.
const schema = z.object({
  coverId: z
    .string()
    .regex(/^[1-9]\d{0,15}$/, "Pick a cover.")
    .transform(Number)
    .refine(Number.isSafeInteger, "Pick a cover."),
  title: z.string().trim().min(1, "Enter a title.").max(300, "The title can have at most 300 characters."),
  authors: z
    .array(z.string().trim().max(200, "Each author can have at most 200 characters."))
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
    coverId: formData.get("coverId"),
    title: formData.get("title"),
    authors: formData.getAll("author"),
    status: formData.get("status"),
    format: formData.get("format"),
  };
  const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");
  const values = {
    coverId: str(raw.coverId),
    title: str(raw.title),
    authors: raw.authors.map(str),
    status: str(raw.status),
    format: str(raw.format),
  };

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const errors: NonNullable<CreateBookState["errors"]> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as keyof typeof errors;
      (errors[field] ??= []).push(issue.message);
    }
    return { errors, values };
  }
  const input = parsed.data;

  let cover: Awaited<ReturnType<typeof processCover>>;
  try {
    cover = await processCover(await fetchCover(input.coverId));
  } catch {
    return { error: COVER_ERROR, values };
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
      });
      await tx.insert(bookAuthor).values(input.authors.map((name, position) => ({ bookId, authorId: idOf.get(name)!, position })));
    });
  } catch (error) {
    console.error("Saving the book failed:", errorSummary(error));
    await deleteFile(coverKey.split("/")).catch(() => {}); // no orphan file
    return { error: "We couldn't save the book. Try again.", values };
  }
  redirect("/library");
}
