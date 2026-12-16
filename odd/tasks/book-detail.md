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
- [ ] T2a — S1, S3, S5 — backend: `getBook`, `updateStatus`, `updateBook` (incl. cover change by upload or another edition), `deleteBook` (row + cover file), tests — worker (Risk: item 1, item 2) — commit: _pending_
- [ ] T2b — S1–S4 — `/library/[bookId]` page per `book-detail/01-bookplate-page.html` (detail, one-click status, in-place edit, delete confirmation) — worker — commit: _pending_
- [ ] T3 — independent verification — gentle-ai-verify — commit: none

## Log

- **L1** (user, verbatim): "vamos con el 1" — reply to "¿Con cuál seguimos?" (1 = book detail).
- **L2** (user answers): reading dates "Solo el estado actual"; cover on edit "Sí"; design "Sí, direcciones primero". `docs/product.md` open question updated accordingly.
- **L3** (T1): design directions in `design/book-detail/` — 01-bookplate-page (full page, in-place edit), 02-library-panel (side panel / bottom sheet, Prev/Next), 03-catalog-card (focused index card, edit as a card state); Ex libris, S1–S4 covered; parent reviewed the detail frames; none chosen yet, `design.json` links this feature.
- **L4** (user pick, verbatim): "01" — chosen artboard `design/book-detail/01-bookplate-page.html`; 02 and 03 stay as alternatives. Implement handoff requested.
