# Babel — pre-deploy hardening

Fix the deploy-relevant advisories from the reviews and verifications of steps 4–5 before Babel is published.
Branch: `feat/hardening` (stacked on `feat/brand`). Delivery strategy: `ask-on-risk`. Forecast: ~500 authored lines. Risk: item 2 (abuse limits at public endpoints) and item 1 (additive schema change for idempotency): independent verify, native review.

## Specs

- **S1 — Scope.** User: "si" — reply to: "¿La hago ahora?" about the pre-deploy hardening batch: "límites por usuario en búsquedas, altas y uploads; que un doble envío no duplique libros; loguear fallas de portada; no perder el formulario si Open Library falla; revisar el límite de 6 MB que hoy también aplica a sign-in."
- **S2 — Per-user limits.** odd/tasks/add-book.md L4/L5 (R1-001) and odd/tasks/upload-cover.md L3/L5: an authenticated user can loop search and createBook (each save downloads or decodes up to 5 MB / 50 MP and writes a file). Add per-user limits for search and for saves (including uploads); also send an identifying `User-Agent` on Open Library requests (verify L4).
- **S3 — Idempotent create.** R3-double-submit-duplicates / R4-non-idempotent-create: a double submit (no-JS double click, browser re-POST) creates two books and two cover files.
- **S4 — Observability.** R4-cover-failures-unlogged (actions.ts cover path, fetchCover discards the cause) and upload R4-003 (decode failures unlogged): log the cause server-side without leaking paths, tokens or query params (use the existing `errorSummary` approach).
- **S5 — Picked form survives Open Library failures.** R4-pick-researches-live: the picked edition is re-resolved by a live search on every render; if Open Library fails (e.g. re-render after a no-JS validation error) the form and its values disappear.
- **S6 — Body limit on unauthenticated actions.** Upload R4-001: `experimental.serverActions.bodySizeLimit: "6mb"` is global, so sign-in/sign-up Server Actions buffer up to 6 MB unauthenticated.
- **S7 — Redirect bodies.** R3-redirect-body-not-released (openlibrary.ts:76-79): redirect responses' bodies are not cancelled before the next hop.

## Tasks

- [ ] T1 — S1–S7 — hardening batch with tests — worker (Risk: item 2, item 1) — commit: _pending_
- [ ] T2 — S2–S7 — independent verification — gentle-ai-verify — commit: none

## Log

- **L1** (user, verbatim): "si" — reply to the proposal to do the pre-deploy hardening batch now.
