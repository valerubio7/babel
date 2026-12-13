# Babel — upload a cover from disk

Step 5 of the build order in `docs/architecture.md`: "Agregar libro: carga de la imagen desde el disco."
Branch: `feat/upload-cover` (stacked on `feat/add-book`). Delivery strategy: `ask-on-risk`. Forecast: ~450 authored lines. T1 is high risk (item 2: untrusted file upload at a trust boundary, data writes): own commit, independent verify, native review.

## Specs

- **S1 — Scope.** User: "segui" — reply to: "¿Hago esa tanda, o seguimos con el paso 5: subir la portada desde el disco?"
- **S2 — Flow.** `docs/product.md` flow 3, step 4: "Si ninguna edición coincide, o la portada no es la correcta, cargás la imagen desde tu disco." Both cases: (a) no edition found or none wanted → add the book manually (title, authors, status, format, image file); (b) an edition is picked but its cover is wrong → keep the prefilled data and use the uploaded image instead of the Open Library cover.
- **S3 — Upload rules.** `docs/architecture.md` "Pipeline de portadas" step 1: "la persona elige un archivo de imagen de su computadora y el formulario lo sube. Límite: 5 MB, configurado con `serverActions.bodySizeLimit`". Step 2: "Si sharp no puede decodificar los bytes, el archivo no es una imagen y se rechaza. Nunca confiamos en el MIME type declarado." Security rule 4: "Las cargas se decodifican antes de guardarse, y el archivo guardado es siempre nuestro propio WebP re-codificado."
- **S4 — Same pipeline and validation.** The uploaded bytes go through `processCover` and `saveCover` (`src/lib/covers.ts`), and the same Zod validation, session-only userId and transactional save as `createBook` (odd/tasks/add-book.md L2).

## Tasks

- [ ] T1 — S1–S4 — upload support in `createBook` (or a sibling action), `bodySizeLimit`, upload UI in `/library/new`, tests — worker (Risk: item 2) — commit: _pending_
- [ ] T2 — S2–S4 — independent verification — gentle-ai-verify — commit: none

## Log

- **L1** (user, verbatim): "segui" — after step 4 closed with 15 non-blocking review advisories; the hardening batch (rate limits, idempotency, logging, pick re-search, NUL, docs) stays pending before a public deploy (odd/tasks/add-book.md L4–L5).
