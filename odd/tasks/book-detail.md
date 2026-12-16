# Babel — book detail

Step 6 of the build order in `docs/architecture.md`: "Detalle del libro: cambio de estado, editar, borrar." Design directions first, then implementation.
Branch: `feat/book-detail` (stacked on `feat/hardening`). Delivery strategy: `ask-on-risk`. Forecast: ~700 authored lines. Risk: item 1 (deleting stored data and cover files) and item 2 (owner checks on update/delete): independent verify, native review.

## Specs

- **S1 — Scope.** User: "vamos con el 1" — the book detail step (`docs/product.md` flow 4): "Abrir un libro. Ves la portada en grande, con título, autores, estado, formato y fecha de registro. Cambiás el estado con un clic. Editás o borrás."
- **S2 — Reading dates.** User: "Solo el estado actual" — no start/finish dates or re-reads (`docs/product.md` open question closed).
- **S3 — Cover on edit.** User: "Sí" — editing can change the cover: upload another image or choose another Open Library edition; the old cover file is deleted.
- **S4 — Design first.** User: "Sí, direcciones primero" — Ex libris artboards to choose from before implementing.
- **S5 — Rules already in force.** `docs/architecture.md` security rules 1–5 and 11 (owner from the session; `where id = ? and user_id = ?`; Zod at the boundary; no client URLs; uploads re-encoded; DB errors logged with `errorSummary`), the cover pipeline and per-user save limit (odd/tasks/hardening.md), and "Al borrar un libro se borra también su archivo" (Pipeline de portadas step 5).

## Tasks

- [x] T1 — S1–S4 — 3 detail directions in `design/book-detail/` (Ex libris) — worker — commit: this commit (design: add book detail directions)
- [x] T2a — S1, S3, S5 — backend: `getBook`, `updateStatus`, `updateBook` (incl. cover change by upload or another edition), `deleteBook` (row + cover file), tests — worker (Risk: item 1, item 2) — commit: see L6
- [ ] T2b — S1–S4 — `/library/[bookId]` per `book-detail/04-bookplate-floating.html`: floating window over the library via intercepting routes, full page on direct load (01 layout); detail, one-click status, in-place edit, delete confirmation — worker — commit: _pending_
- [ ] T3 — independent verification — gentle-ai-verify — commit: none

## Log

- **L1** (user, verbatim): "vamos con el 1" — reply to "¿Con cuál seguimos?" (1 = book detail).
- **L2** (user answers): reading dates "Solo el estado actual"; cover on edit "Sí"; design "Sí, direcciones primero". `docs/product.md` open question updated accordingly.
- **L3** (T1): design directions in `design/book-detail/` — 01-bookplate-page (full page, in-place edit), 02-library-panel (side panel / bottom sheet, Prev/Next), 03-catalog-card (focused index card, edit as a card state); Ex libris, S1–S4 covered; parent reviewed the detail frames; none chosen yet, `design.json` links this feature.
- **L4** (user pick, verbatim): "01" — chosen artboard `design/book-detail/01-bookplate-page.html`; 02 and 03 stay as alternatives. Implement handoff requested.
- **L5** (T1, follow-up): user asked "puede ser 01 pero flotante?" — added `design/book-detail/04-bookplate-floating.html` (the 01 composition in a floating window over the dimmed library; same frames; mobile as a full-height sheet); appended to design.json; awaiting confirmation.
- **L6** (T2a evidence): `book-schema.ts` (shared Zod pieces, `bookIdSchema`), `getBook` (shared row folding with listBooks; null for malformed/missing/other user), `updateStatus`, `updateBook` (cover by upload or coverId, save limit only when the cover changes, new file before the transaction, old file deleted after commit, new file deleted on DB failure, same-bytes guard), `deleteBook` (owner-scoped delete returning the key, file deleted after commit, log-only on failure); all `(prev, formData)` form actions; orphan authors kept (documented); docs "Editar y borrar". RED 21/23 fail → GREEN 23/23 (`tests/book-detail.test.ts`, direct-call pattern). Parent reran: build 0, test 220/220, lint 0, tsc 0. Commit: `feat: add book detail actions for status, edit and delete`.
- **L7** (T3a verify of `0f8385c`): S1, S5 pass; S3 FAIL. Blocking: `updateBook` reads `current` outside the transaction and cover keys are content-addressed (`<bookId>-<sha16>`), so a same-bytes edit (key = current K0, never deleted) overlapped by a cover-change edit (commits K1, deletes K0) commits the row back to K0 → row points to a missing file (deterministic repro R3; 4–7/60 natural runs). Should-fix: orphan files when delete overlaps a same-bytes edit (30/30) and when two cover changes overlap. Notes: upload decoded before the ownership check; not-found responses identical for foreign/missing ids (good). Owner checks, spoofed fields, validation parity, limiter and logs all pass. Parent plan: unique key per save + `SELECT … FOR UPDATE` inside the transaction to read the current key, old file deleted after commit, new file deleted on rollback/BookGone. Sent back to the T2a worker.
- **L8** (user, verbatim): "dale la 04" — chosen artboard is now `design/book-detail/04-bookplate-floating.html` (01 stays as the direct-load full page); implement handoff requested.
- **L9** (fix of L7): `saveCover` keys are `<bookId>-<16 random hex>.webp` (never content-derived, so two saves never share a key); `updateBook` locks the row (`SELECT cover_key … FOR UPDATE`) inside the transaction, deletes the locked old key after commit and the new file on rollback/BookGone; same-bytes special case removed; docs updated. Tests: R3, R2, overlapping cover changes, D2/D3 triggers, O1, O3, 2×30 natural-concurrency runs. RED on old code: R3, R2, overlap and both natural runs failed. GREEN: parent reran build 0, test 229/229, `tests/book-detail.test.ts` 32/32 twice more, lint 0, tsc 0 (a first parent run failed only because Docker had stopped babel-db; restarted). Commit: `fix: serialize book edits and give every cover save its own key`.
