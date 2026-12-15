import {
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

export * from "./auth-schema";

export const bookStatus = pgEnum("book_status", ["pending", "reading", "finished"]);
export const bookFormat = pgEnum("book_format", ["physical", "digital"]);

export const book = pgTable(
  "book",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    status: bookStatus("status").notNull().default("pending"),
    format: bookFormat("format").notNull(),
    coverKey: text("cover_key").notNull(),
    coverWidth: integer("cover_width").notNull(),
    coverHeight: integer("cover_height").notNull(),
    submissionToken: text("submission_token"), // one-time token of the add-book form: a second post with it creates nothing (null for older books)
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("book_user_id_created_at_idx").on(t.userId, t.createdAt), uniqueIndex("book_user_id_submission_token_idx").on(t.userId, t.submissionToken)],
);

export const author = pgTable(
  "author",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
  },
  (t) => [unique("author_user_id_name_unique").on(t.userId, t.name)],
);

export const bookAuthor = pgTable(
  "book_author",
  {
    bookId: uuid("book_id")
      .notNull()
      .references(() => book.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => author.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
  },
  (t) => [primaryKey({ columns: [t.bookId, t.authorId] })],
);
