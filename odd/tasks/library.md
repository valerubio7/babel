# Babel — library grid

Step 3 of the build order in `docs/architecture.md`: the signed-in user's library page reads their books from the database and shows them as designed in `design/library/07-gallery-reading.html`, with seeded data for development.
Branch: `feat/library` (stacked on `feat/auth`). Delivery strategy: `ask-on-risk`. Forecast: ~900 authored lines. T1 is high risk (item 2: serving files per user, path handling): own commit, independent verify, native review.

## Specs

- **S1 — Scope.** User: "segui" — reply to: "El siguiente paso es el 3: la grilla de la biblioteca leyendo de la base." Build order step 3 (`docs/architecture.md`): "Grilla del registro leyendo de la base (datos de seed)."
- **S2 — Look.** The chosen direction `design/library/07-gallery-reading.html` (L15 of `odd/tasks/babel-foundation.md`: "bien m gusta") and the tokens/component rules in `design/system.md`: header (wordmark, search "Search titles and authors", "Add book"), "Your library" title, toolbar with status and format pill filters + live count + "Sorted by date added", "Reading · N" band with large covers, "Library · N" masonry of the non-reading books (newest first, shortest-column-first, chronological DOM order), light captions (title, author, SVG status icon, "Digital" tag only for digital books), no-results state with "Clear filters", empty-library state with "Add book". Filter rules from L13 of the foundation document: status All → band + grid; Reading → only the band; Pending/Finished → only the grid; format and search apply to both.
- **S3 — Data.** `docs/product.md` "Qué es un libro": title, ordered authors, cover (width and height stored), status, format, registered date (`created_at`). `docs/architecture.md` security rule 1: every query is scoped by the session user, never by input.
- **S4 — Covers.** `docs/architecture.md` "Pipeline de portadas" steps 5–6: files live at `COVERS_DIR/<userId>/<bookId>-<contentHash>.webp`; a route handler at `/covers/[...path]` serves them with `Cache-Control: private, max-age=31536000, immutable` only when the session belongs to the `userId` in the path; security rule 5: file paths never come from input and anything resolving outside `COVERS_DIR` is rejected.
- **S5 — Seed.** Development data for one existing account: the 32 books of the artboards (titles, authors, status, format, ratio, colors, dates), each with a generated WebP cover at its real ratio.

## Tasks

- [x] T1 — S3, S4, S5 — `src/lib/storage.ts`, `/covers/[...path]` route, `src/features/books/queries.ts`, seed script, tests — worker (Risk: item 2) — commit: this commit (feat: serve per-user covers and seed library data)
- [ ] T2 — S1, S2, S3 — library page UI: header, toolbar, filters in the URL, Reading band, masonry, captions, empty/no-results states — worker — commit: _pending_
- [ ] T3 — S2–S4 — independent verification — gentle-ai-verify — commit: none

## Log

- **L1** (user, verbatim): "segui" — after the auth step closed; the announced next step was "la grilla de la biblioteca leyendo de la base".
- **L2** (T1 evidence): sharp 0.35.6; `src/lib/storage.ts` (exactly `[dir, file]`, allow-list patterns, resolve + realpath + lstat checks under COVERS_DIR); `/covers/[...path]` (401 without session, 404 for another user's or missing or invalid path, 200 webp with private immutable cache + nosniff); `listBooks(userId)` one left-join query, filtering left to the page (needs all books client-side for live counts, accent-insensitive search and re-layout); `bun run db:seed <email>` (existing users only, covers generated before the row swap in one transaction, old files deleted last, refuses production without --force). RED: "Cannot find module" for storage/queries/seed-data. Parent reran: build 0, test 68/68 (546 expects), lint 0, tsc 0. Dev DB has no users yet, so the seed was not run there.
- **L3** (T1 verify + review): verify S3/S4/S5 pass, no blockers (32 traversal variants, symlinks, 2 users, seed failure injection). Native review of `67460de` (base `f1ad4a4`, escalated item 2, untracked T2 files excluded): approved, burned (`review-0eb143744e858c13`). Advisories R1-001, R3-seed-cleanup-deletes-committed-covers, R4-seed-postcommit-cleanup (scripts/seed.ts:99-103): a failed old-cover delete after the commit made the catch delete the new, already referenced covers. Parent fix: old-file deletes run after the try and only warn. RED (original code): stderr "Invalid storage path" from the post-commit cleanup; GREEN after the fix. Note: running tests while a worker uses babel_test/port 3199 makes both runs interfere.
