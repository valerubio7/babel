# Babel — Architecture

Read `docs/product.md` first. This document explains how Babel is built and why.

## Stack

| Concern | Choice | Why |
| --- | --- | --- |
| Framework | **Next.js** (App Router, TypeScript) | Full-stack in one deploy: Server Components for reads, Server Actions for writes. Largest ecosystem. |
| Database | **Postgres** (Neon) | A public multi-user app on serverless hosting needs a real networked database. Free tier, branching for previews. |
| ORM | **Drizzle** | Typed SQL with no runtime engine. Migrations are plain SQL files you can read. |
| Auth | **Better Auth** | Self-hosted, stores sessions and users in our own Postgres through its Drizzle adapter. No per-user pricing. |
| Images | **Cloudflare R2** + **sharp** | S3-compatible object storage with no egress fees. Covers are the heaviest part of the app, so egress cost matters. |
| Styling | **Tailwind CSS** | Ships with the Next.js starter. Design tokens live in CSS variables. |
| Hosting | **Vercel** | Zero-config for Next.js. |

## System overview

```
Browser ──► Next.js on Vercel
              ├─ Server Components ──► Drizzle ──► Postgres (Neon)
              ├─ Server Actions    ──► Drizzle / R2
              ├─ /api/auth/*       ──► Better Auth ──► Postgres
              └─ cover pipeline    ──► Open Library / Google Books (fetch)
                                   ──► sharp (decode, resize, measure)
                                   ──► R2 (store)
Browser ◄── cover images served from the R2 public domain (through next/image)
```

## Data model

```
user (Better Auth tables: user, session, account, verification)
  │ 1
  │
  │ n
book ─────────────── n ┬ book_author ┬ n ─────────────── author
  id          uuid pk  │ book_id     │                   id         uuid pk
  user_id     fk       │ author_id   │                   user_id    fk
  title       text     │ position    │                   name       text
  status      enum     └─────────────┘                   unique(user_id, name)
  format      enum
  cover_key   text      -- R2 object key
  cover_width  int      -- pixels, after processing
  cover_height int
  created_at  timestamptz  -- "registered at"
  updated_at  timestamptz
```

- `status`: Postgres enum `pending | reading | finished`, default `pending`.
- `format`: Postgres enum `physical | digital`.
- `created_at` *is* the registration date. There is no separate column.

### Decision: authors as a table, not a `text[]`

An `authors text[]` column on `book` would be the smallest model, and it was considered. We chose a join table with `position` because:

- the order of authors matters and stays explicit;
- "all books by Borges" is a natural view for a collection, and it becomes a plain indexed join;
- fixing a misspelled author name updates every book at once.

Authors belong to a user (`author.user_id`) and are never shared across libraries. One user's typo never leaks into another user's data, and there is nothing to moderate.

### Decision: cover dimensions live in the database

The masonry grid has to place every card **before** its image loads. Otherwise the layout jumps as images arrive. Storing `cover_width` and `cover_height` lets the server send the exact aspect ratio with the first HTML. This is the core technical detail of the product.

## Covers pipeline

Every cover, searched or uploaded, goes through the same server-side pipeline and ends up in our own storage.

1. **Get bytes.**
   - *Search:* the server builds the image URL from an Open Library cover ID or a Google Books volume ID returned by our own search call. **The client never sends a URL.** It sends an ID, and the server fetches only from an allow-list of hosts. That prevents SSRF.
   - *Upload:* the client sends a file. Limit: 5 MB, set through `serverActions.bodySizeLimit`, because the 1 MB default is too small for a phone photo.
2. **Decode with sharp.** If sharp cannot decode the bytes, the file is not an image and is rejected. We never trust the declared MIME type.
3. **Normalize.** Apply EXIF rotation, resize to a maximum width of 800 px (never upscale), and encode as WebP.
4. **Measure.** Read the final width and height and save them on the book.
5. **Store.** Write to R2 at `covers/<userId>/<bookId>-<contentHash>.webp`. The content hash makes the file immutable, so it is safe to cache forever.
6. **Serve.** `next/image` with the R2 public domain in `images.remotePatterns`.

Why copy covers instead of hotlinking them: external cover APIs are slow, sometimes return 1×1 placeholders, and can change their URLs. A collection app cannot have broken covers.

## Search

A Server Action calls Open Library `search.json` (title, author, ISBN, cover ID). If it finds nothing usable, the action falls back to the Google Books API. Results are normalized to one shape:

```ts
type EditionCandidate = {
  source: "openlibrary" | "googlebooks";
  sourceId: string;      // cover id / volume id
  title: string;
  authors: string[];
  coverPreviewUrl: string;  // for the picker only; never stored
};
```

Search runs on the server, so API keys stay secret, the client sees one stable shape, and we can add rate limiting later in a single place.

## Masonry grid

- **Layout algorithm:** "shortest column first", computed in a small client component from the known aspect ratios and the container width. Each card is absolutely positioned with `transform: translate(x, y)`.
- **DOM order stays chronological.** CSS `columns` was rejected because it orders items top-to-bottom per column, which breaks both reading order and keyboard tab order.
- **Motion:** when filters change, cards move with a CSS `transform` transition (FLIP for free, because only `transform` changes). Under `prefers-reduced-motion` they jump without transition.
- **SSR:** the server renders the cards with their aspect ratio in a simple CSS grid fallback. The client then upgrades to masonry, so there is no blank screen before hydration.
- Revisit native CSS masonry once it is stable in all major browsers.

## Project structure

```
src/
  app/
    (marketing)/page.tsx          # public landing
    (auth)/sign-in/page.tsx
    (app)/library/page.tsx        # the grid
    (app)/library/new/page.tsx    # search + upload
    (app)/library/[bookId]/page.tsx
    api/auth/[...all]/route.ts    # Better Auth handler
  db/
    schema.ts                     # Drizzle tables
    index.ts                      # db client
  lib/
    auth.ts                       # Better Auth config + getSession helper
    storage.ts                    # R2 client
    covers.ts                     # sharp pipeline
    search/                       # openlibrary.ts, googlebooks.ts
  features/books/
    actions.ts                    # Server Actions (create, update, delete)
    queries.ts                    # reads, always scoped by userId
    components/                   # Masonry, BookCard, StatusPill...
drizzle/                          # generated SQL migrations
```

The rule for `features/`: code that knows about books lives there. `lib/` holds infrastructure that does not know what a book is.

## Security rules

1. **Every query is scoped by the session user.** `queries.ts` and `actions.ts` read `userId` from the session, never from input. A book id from the client is always checked with `where id = ? and user_id = ?`.
2. **Validate every Server Action input** at the boundary with Zod: title length, author count, enums, file size.
3. **No client-supplied URLs are fetched** (see Covers pipeline).
4. **Uploads are decoded before storage**, and the stored file is always our own re-encoded WebP.
5. Secrets stay in environment variables (`.env.local`, Vercel env). `.env.example` lists the names only.

## Environment

```
DATABASE_URL=            # Neon Postgres connection string
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
R2_PUBLIC_URL=
GOOGLE_BOOKS_API_KEY=    # optional; search falls back to Open Library only
```

## Build order

1. Scaffold + schema + first migration *(this foundation)*.
2. Auth (Better Auth, sign-in page, protected `(app)` layout).
3. Library grid reading from the database (seeded data).
4. Add book: search → pick → cover pipeline → save.
5. Add book: manual upload fallback.
6. Book detail: status change, edit, delete.
7. Deploy (Vercel + Neon + R2).

Each step is one reviewable PR.
