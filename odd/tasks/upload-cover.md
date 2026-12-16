# Babel — upload a cover from disk

Step 5 of the build order in `docs/architecture.md`: "Agregar libro: carga de la imagen desde el disco."
Branch: `feat/upload-cover` (stacked on `feat/add-book`). Delivery strategy: `ask-on-risk`. Forecast: ~450 authored lines. T1 is high risk (item 2: untrusted file upload at a trust boundary, data writes): own commit, independent verify, native review.

## Specs

- **S1 — Scope.** User: "segui" — reply to: "¿Hago esa tanda, o seguimos con el paso 5: subir la portada desde el disco?"
- **S2 — Flow.** `docs/product.md` flow 3, step 4: "Si ninguna edición coincide, o la portada no es la correcta, cargás la imagen desde tu disco." Both cases: (a) no edition found or none wanted → add the book manually (title, authors, status, format, image file); (b) an edition is picked but its cover is wrong → keep the prefilled data and use the uploaded image instead of the Open Library cover.
- **S3 — Upload rules.** `docs/architecture.md` "Pipeline de portadas" step 1: "la persona elige un archivo de imagen de su computadora y el formulario lo sube. Límite: 5 MB, configurado con `serverActions.bodySizeLimit`". Step 2: "Si sharp no puede decodificar los bytes, el archivo no es una imagen y se rechaza. Nunca confiamos en el MIME type declarado." Security rule 4: "Las cargas se decodifican antes de guardarse, y el archivo guardado es siempre nuestro propio WebP re-codificado."
- **S4 — Same pipeline and validation.** The uploaded bytes go through `processCover` and `saveCover` (`src/lib/covers.ts`), and the same Zod validation, session-only userId and transactional save as `createBook` (odd/tasks/add-book.md L2).

## Tasks

- [x] T1 — S1–S4 — upload support in `createBook` (or a sibling action), `bodySizeLimit`, upload UI in `/library/new`, tests — worker (Risk: item 2) — commit: see L4
- [x] T2 — S2–S4 — independent verification — gentle-ai-verify — commit: none

## Log

- **L1** (user, verbatim): "segui" — after step 4 closed with 15 non-blocking review advisories; the hardening batch (rate limits, idempotency, logging, pick re-search, NUL, docs) stays pending before a public deploy (odd/tasks/add-book.md L4–L5).
- **L2** (T1 evidence): `experimental.serverActions.bodySizeLimit: "6mb"` (Next 16.5 keeps it under experimental; 6 MB so our 5 MB check answers first); `processUpload` (sharp format allow-list jpeg/png/webp/heif/gif/tiff, SVG and everything else refused, first frame only); createBook takes `coverId` or a non-empty `cover` file (file wins), size from the bytes, NUL rejected in title/authors; `/library/new?manual=1` manual form and "Use my own image instead" with live preview; docs. RED 21/23 fail; GREEN 23/23. Parent: removed HEIC from user-facing text (bundled sharp has no HEVC decoder).
- **L3** (T2 verify): S2–S4 pass, no blockers; 40+ upload probes (size window, MIME/extension spoofing, SVG variants incl. XXE/external refs, polyglots, truncated files, header bombs, 50k-frame GIF, filenames with traversal/NUL, EXIF/GPS stripped, DB failure → no orphan), real Chromium with and without JS, keyboard, 390 px; 10 concurrent 5 MB uploads keep the server responsive (RSS +~30 MB each). Should-fix: >6 MB bodies end in Next's generic error page and lose the form; docs still quoted HEIC; no per-user throttle (R1-001, now cheaper to abuse).
- **L4** (parent fixes + commit): client-side 5 MB check in AddBookForm (clears the input and shows "That image is larger than 5 MB." without a round trip; checked in Chromium: 7 MB → error and no file kept, 4 MB → no error); docs error text without HEIC. Parent reran: build 0, test 160/160 (1264 expects), lint 0, tsc 0. Commit: `feat: upload a cover from disk`.
- **L5** (native review of `48b8c42` alone, base `65b1ff4`, via a temporary worktree because the range with the design artboards exceeded the reviewer context budget): escalated item 2; lenses risk, resilience, reliability; 3 runs; approved, burned (`review-12a84fcd81910cf9`). Advisories: R1-001 no per-user throttle, uploads make abuse cheaper (actions.ts:89-92); R4-001 the 6 MB body limit is global, also for unauthenticated sign-in/sign-up actions (next.config.ts:7); R4-002 >6 MB without JS ends in the generic 500 (next.config.ts:7); R4-003 upload decode failures unlogged (actions.ts:93-94). All join the pre-deploy hardening batch.
