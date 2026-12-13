import { beforeAll, expect, test } from "bun:test";
import { resetDb, signUpUser } from "./helpers";

let db: Awaited<ReturnType<typeof resetDb>>;
let ada: { id: string };
let bob: { id: string };

beforeAll(async () => {
  db = await resetDb();
  ada = await signUpUser("lista-ada@example.com");
  bob = await signUpUser("lista-bob@example.com");
  const { book, author, bookAuthor } = await import("../src/db/schema");
  const mk = async (userId: string, title: string, day: number, authors: string[]) => {
    const [b] = await db
      .insert(book)
      .values({
        userId,
        title,
        status: "reading",
        format: "digital",
        coverKey: `${userId}/${title}-0123456789abcdef.webp`,
        coverWidth: 600,
        coverHeight: 900,
        createdAt: new Date(`2026-01-${String(day).padStart(2, "0")}T12:00:00Z`),
      })
      .returning();
    for (const [position, name] of authors.entries()) {
      const [a] = await db
        .insert(author)
        .values({ userId, name })
        .onConflictDoUpdate({ target: [author.userId, author.name], set: { name } })
        .returning();
      await db.insert(bookAuthor).values({ bookId: b.id, authorId: a.id, position });
    }
    return b;
  };
  await mk(ada.id, "Old", 1, ["Zeta"]);
  await mk(ada.id, "New", 20, ["Zed", "Alpha", "Mid"]); // position order, not alphabetical
  await mk(ada.id, "Anon", 10, []);
  await mk(bob.id, "Bobs", 25, ["Bob Author"]);
});

test("listBooks returns only the user's books, newest first, with ordered authors and cover data", async () => {
  const { listBooks } = await import("../src/features/books/queries");
  const books = await listBooks(ada.id);
  expect(books.map((b) => b.title)).toEqual(["New", "Anon", "Old"]);
  expect(books[0].authors).toEqual(["Zed", "Alpha", "Mid"]);
  expect(books[1].authors).toEqual([]);
  expect(books[0]).toMatchObject({
    status: "reading",
    format: "digital",
    coverUrl: `/covers/${ada.id}/New-0123456789abcdef.webp`,
    coverWidth: 600,
    coverHeight: 900,
  });
  expect(books[0].createdAt).toEqual(new Date("2026-01-20T12:00:00Z"));
  expect(typeof books[0].id).toBe("string");
  expect(JSON.stringify(books)).not.toContain("Bob");
});

test("another user's books never appear, and an unknown user gets none", async () => {
  const { listBooks } = await import("../src/features/books/queries");
  expect((await listBooks(bob.id)).map((b) => b.title)).toEqual(["Bobs"]);
  expect(await listBooks("nobody")).toEqual([]);
});
