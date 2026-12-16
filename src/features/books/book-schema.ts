import { z } from "zod";

const hasNoNul = (s: string) => !s.includes("\0"); // Postgres text cannot hold NUL

// Form encoding: `title`, `status`, `format` once each; authors as repeated `author` fields (order kept);
// the cover is EITHER `coverId` (Open Library) OR an uploaded file in `cover`, which wins when it is not empty.
// Blank author inputs are dropped (an empty extra row is not an error); duplicates are dropped case-insensitively.
export const coverIdSchema = z
  .string()
  .regex(/^[1-9]\d{0,15}$/, "Pick a cover.")
  .transform(Number)
  .refine(Number.isSafeInteger, "Pick a cover.");

export const bookSchema = z.object({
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

/** A book id from a form: anything that is not a uuid is "not found" (Postgres would throw on the cast). */
export const bookIdSchema = z.uuid();
