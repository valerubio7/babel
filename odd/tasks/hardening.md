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

- [x] T1 — S1–S7 — hardening batch with tests — worker (Risk: item 2, item 1) — commit: see L4
- [x] T2 — S2–S7 — independent verification — gentle-ai-verify — commit: none

## Log

- **L1** (user, verbatim): "si" — reply to the proposal to do the pre-deploy hardening batch now.
- **L2** (environment incident): at 18:53:05 UTC `babel-db-1` stopped and `kation-db-1` (another project) took 127.0.0.1:5433. The running T2 verify was cancelled; nothing was written to kation-db (it has no `postgres` role, so every connection failed authentication). User chose "Mover Babel al 5434": compose, README and the test default moved to 5434 (commit `573e0db`). The parent's earlier full run (192/192) predates the switch and ran on babel-db.
- **L3** (T2 verify, on 5434): S2, S3, S4, S5, S7 pass; S6 partially met. Evidence: 50 parallel searches → exactly 30 allowed; 20 parallel saves → 10/10; header not spoofable; same token ×8 concurrent → 1 book, 1 file; migration additive (NULLs allowed); one safe log line per cover/upload failure; pick survives Open Library down; redirect bodies cancelled. Should-fix: (1) S6 — Next buffers the body for the proxy up to `proxyClientMaxBodySize` (10 MB default) before the 413, so docs/architecture.md:164 and src/proxy.ts:12 overclaim (40×10 MB to /sign-in: RSS 124→405 MB); (2) limiter first-insert race: insert uses id = key but arbitrates ON CONFLICT (key) → 23505 on rate_limit_pkey, 3/20 parallel first saves → 500 (src/lib/rate-limit.ts:17); (3) token pre-check and overLimit in createBook not caught → 500 and Next logs the query with `book-save|<userId>` (actions.ts:96-97). Notes: decode logs only "Error"; error-response bodies not cancelled (openlibrary.ts:49, :95); `?pick` without q shows the note. Sent back to the T1 worker.
- **L4** (verify fixes + commit): limiter insert uses `gen_random_uuid()::text` so only `key` conflicts (RED: 5xx + `rate_limit_pkey` with 20 simultaneous first saves; GREEN: 10 books, 10 limited, no 5xx); createBook token pre-check and `overLimit` caught → generic form error, `errorSummary` log only (RED: 500 with table renamed); `experimental.proxyClientMaxBodySize: "6mb"` (lowest value that never truncates a legit 5 MB upload; Next keeps reading up to it, then the proxy 413s) with honest proxy comment and docs, plus a Spanish deploy check for a Traefik `buffering` limit (~64 KB) on /sign-in and /sign-up; non-redirect error bodies cancelled. Parent reran: build 0, test 197/197, lint 0, tsc 0. Commit: `feat: harden search, saves and auth bodies before deploy`.
- **L5** (native review of `573e0db`+`2785ed7`, base `bbdfcdb`): escalated item 2; lenses risk, resilience, reliability; approved, burned (`review-e7195c87e3c4887f`). Advisories: R1-001 the Traefik deploy check omitted anonymous POSTs to `/library/*` (also buffered up to 6 MB) — docs fixed in the follow-up commit; R3-fragile-warning-assertion (tests/hardening.test.ts:350-358, depends on Next's warning wording and 200 ms sleeps); R3-search-limit-counts-every-get (src/proxy.ts:30, prefetch/RSC requests would count; result links use `prefetch={false}` per the verify).
