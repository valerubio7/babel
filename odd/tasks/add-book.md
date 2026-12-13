# Babel — add a book (Open Library)

Step 4 of the build order in `docs/architecture.md`: "Agregar libro: búsqueda en Open Library → elegir → pipeline de portadas → guardar." Manual upload (step 5) is out of scope, but the cover pipeline takes bytes so step 5 can reuse it.
Branch: `feat/add-book` (stacked on `feat/library`). Delivery strategy: `ask-on-risk`. Forecast: ~800 authored lines. T1 is high risk (item 2: server-side fetch of external URLs / SSRF, input validation, data writes): own commit, independent verify, native review.

## Specs

- **S1 — Scope.** User: "segui" — reply to: "El siguiente es el paso 4: agregar un libro buscando en Open Library, con el pipeline de portadas. ¿Sigo?"
- **S2 — Flow.** `docs/product.md` flow 3: "Escribís un título o un ISBN." / "Babel muestra las ediciones que encuentra en Open Library, con sus portadas." / "Elegís una, ajustás título o autores si hace falta, elegís estado y formato, y guardás." Results without a cover are not offered as candidates (`docs/architecture.md` "Búsqueda").
- **S3 — Search.** `docs/architecture.md` "Búsqueda": a server-side call to Open Library `search.json`, normalized to `EditionCandidate { coverId, title, authors, coverPreviewUrl }`; the preview URL is only for the picker and never stored.
- **S4 — Cover pipeline.** `docs/architecture.md` "Pipeline de portadas" steps 1–5: the client never sends a URL, only a cover id; the server downloads only from `covers.openlibrary.org`; sharp decodes (reject non-images, never trust the MIME type), applies EXIF rotation, resizes to max 800 px wide without upscaling, encodes WebP, measures width/height, stores at `COVERS_DIR/<userId>/<bookId>-<contentHash>.webp`.
- **S5 — Validation and isolation.** `docs/architecture.md` security rules 1–4: userId from the session only; every Server Action input validated with Zod at the boundary (title length, author count, enums); no client-supplied URLs fetched; stored file is always our own re-encoded WebP.
- **S6 — Look.** `design/system.md` tokens and component rules (no artboard exists for this screen).

## Tasks

- [x] T1 — S3, S4, S5 — `src/lib/openlibrary.ts`, `src/lib/covers.ts`, `createBook` Server Action, tests — worker (Risk: item 2) — commit: this commit (feat: add books from Open Library with the cover pipeline)
- [ ] T2 — S2, S6 — `/library/new` page: search, candidates, edit form, save → `/library` — worker — commit: _pending_
- [ ] T3 — S2–S5 — independent verification — gentle-ai-verify — commit: none

## Log

- **L1** (user, verbatim): "segui" — after step 3 closed; the proposal was step 4, add a book via Open Library search with the cover pipeline.
- **L2** (T1 evidence): zod 4.6.7. `openlibrary.ts`: `searchEditions` (ISBN detection, fields+limit, drops no-cover results, dedupe, 8 s timeout, typed QueryError/OpenLibraryError); `fetchCover` builds `https://covers.openlibrary.org/b/id/<id>-L.jpg?default=false`, follows redirects by hand (max 3 hops, https only, no userinfo/port, hosts covers.openlibrary.org, archive.org, ia<n>/dn<n>.<xx>.archive.org), 5 MB enforced while streaming. Real chain observed: covers.openlibrary.org → archive.org/download/... → ia801400.us.archive.org. `covers.ts`: sharp with limitInputPixels 50 MP, EXIF rotate, ≤800 px wide without enlargement, WebP, measured size. `createBook`: session userId, Zod (coverId, title 1–300, 1–10 authors as repeated `author` fields deduped case-insensitively, enums), cover fetch/process before writes, one transaction with author upsert, file deleted on DB failure, redirect /library. Search is a GET `?q=` form on a Server Component (works without JS). No test seam: fetch stubbed, next/headers mocked. RED 26 fail "Cannot find module"; GREEN. Real smoke: "Rayuela" → coverId 1047466 → 306×500 WebP. Parent fixed `tests/config.test.ts` (the child process auto-loaded the local env file; now `--no-env-file`, commit `79dffa5`). Parent reran: build 0, test 128/128 (1070 expects), lint 0, tsc 0.
