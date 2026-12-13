# Babel — foundation

Define the product idea, the architecture and the visual direction of Babel, and leave a runnable Next.js scaffold.
Branch: `feat/foundation`. Delivery strategy: `ask-on-risk`. Forecast: ~400 authored lines in docs + ~900 in design artboards (generated scaffold excluded).

## Specs

- **S1 — Idea.** "el producto es un lugar para llevar el regisro o dirario personal para logear tu slibros y lecturas en algun lugar personal". The masonry is how the library is shown, not the product. The tagline "una biblicoteca q se siente como una coleccion curado no como una plantilla" is removed everywhere.
- **S2 — Grid.** "Las portadas son el elemento principal y viven en una grilla masonry donde cada tarjeta conserva la proporción real de su tapa, generando una composición editorial."
- **S3 — Book data.** "Cada libro guarda: título, uno o más autores, portada, estado de lectura (pending / reading / finished), formato (physical / digital) y fecha de registro."
- **S4 — Audience.** "es para una necesidad perosnal pero la voy a desplegar en internet para q la gente le interese pueda usarla"
- **S5 — Covers.** "solo buscqueda con open librery y la opcionde cargar la imagen del disco" — search Open Library only; otherwise upload an image file. No Google Books.
- **S6 — Stack.** "Next.js" (chosen over SvelteKit and Astro). "quiero usan bun no node" — Bun instead of Node/npm.
- **S7 — Deliverables.** "Documento de idea + arquitectura", "Direcciones visuales (mockups HTML)", "Scaffold inicial del proyecto" — "Estructura base corriendo, sin features todavía."

- **S8 — Deploy and storage.** "se va  a desplegar en dokploy en un servidor local, no se va a usar cloudflare r2, sino el disco".
- **S9 — Agent files.** "elimina @AGENTS.md".

## Tasks

- [x] T1 — S1–S6, S7(doc) — product + architecture docs in `docs/` — inline — commit: `2eb5b8a`
- [x] T2 — S1–S3, S7(mockups) — 3 visual directions of the library screen in `design/library/` — inline — commit: `f4ff651`
- [x] T3 — S3, S6, S7(scaffold) — Next.js scaffold, Drizzle schema, builds and lints — worker — commit: see L7
- [x] T4 — S1, S5, S8 — rewrite docs/product.md and docs/architecture.md for the new framing, Dokploy, disk storage, Open Library only — inline — commit: see L9
- [x] T5 — S1, S6, S9 — switch to Bun, delete AGENTS.md, remove the tagline from README/app — worker — commit: see L10
- [x] T6 — S1–S3 — 3 more visual directions (04–06) in `design/library/` reflecting the personal-log framing — worker — commit: see L12
- [x] T7 — S1–S3 — `07-gallery-reading.html`: Gallery (01) + Reading band from 05, lighter captions, polished filters and header — worker — commit: see L14
- [x] T8 — S2 — design system from `07-gallery-reading.html`: tokens in `src/app/globals.css` (Tailwind v4 `@theme`), `design/system.md` + `design/system.html` — worker — commit: see L16

## Log

- **L1** (user, original request): "Qué es este proyecto — Babel es una aplicación web para registrar los libros que tenés, con una idea central: que la biblioteca se sienta como una colección curada, no una planilla. Las portadas son el elemento principal y viven en una grilla masonry donde cada tarjeta conserva la proporción real de su tapa, generando una composición editorial. Cada libro guarda: título, uno o más autores, portada, estado de lectura (pending / reading / finished), formato (physical / digital) y fecha de registro. ayudame a armar el design, la arquitectura y definir la idea"
- **L2** (user answers): audience = S4; covers = S5; deliverables = S7; stack = asked for a detailed explanation of each option.
- **L3** (decision): after the comparison (Next.js / SvelteKit / Astro; separate API+SPA discarded), the user chose **Next.js**. Shared stack: Drizzle + Postgres (Neon) + Better Auth + Cloudflare R2.
- **L4** (T1 evidence): `docs/product.md`, `docs/architecture.md`. Export and Google sign-in moved to "Candidates after the MVP" (not requested). RDD assess unavailable for the root commit (no base to compare against).
- **L5** (T2 design): `design/library/` with 3 artboards: `01-gallery.html` (Gallery), `02-editorial.html` (Editorial), `03-reading-room.html` (Reading room). Shared masonry: shortest-column-first, absolute transforms, chronological DOM order. Verified by headless Chromium screenshots at 1440 and 390 px; fixed a cover padding bug (`cqi` on the container itself) and the mobile dock overflow.
- **L6** (user): "la docu en espanol porfa" — project documentation (`docs/`, `README.md`) is written in Spanish from now on; code, identifiers and commit messages stay in English. `docs/product.md` and `docs/architecture.md` translated; T3 worker told to write README.md in Spanish.
- **L7** (T3 evidence): Next.js 16.5.1, React 19.3.1, Tailwind 4.3.3, drizzle-orm 0.45, drizzle-kit 0.31, postgres.js 4.3. First migration `drizzle/0000_*.sql` with both enums, 3 tables, unique(user_id,name), cascade FKs, index (user_id, created_at). Parent reran: lint 0, build 0, tsc 0. Parent fix: `drizzle.config.ts` loads `.env.local` via `@next/env` (drizzle-kit does not read it). Blocked: `.env.example` cannot be written by agents (Gentle AI safety policy on `.env*`); the user must create it. Not run: migration against a real database.
- **L8** (user, verbatim): "- quiero usan bun no node
-  elimina @AGENTS.md 
- la frase \"una biblicoteca q se siente como una coleccion curado no como una plantilla\" es mala, elimina eso
- describis el producto como si que se ordenen en mansonry fuera el producto enrealidad el producto es un lugar para llevar el regisro o dirario personal para logear tu slibros y lecturas en algun lugar personal
- sobre la arquitectura: se va  a desplegar en dokploy en un servidor local, no se va a usar cloudflare r2, sino el disco, ademas solo buscqueda con open librery y la opcionde cargar la imagen del disco"
- **L9** (T4 evidence): `docs/product.md` reframed as a personal log of books and readings (masonry = presentation); tagline removed. `docs/architecture.md`: Bun runtime, Dokploy on own server, covers on disk (`COVERS_DIR` volume, served by an owner-checked route handler), Open Library only, upload from disk; R2, Neon, Vercel and Google Books removed. New open question: reading dates (start/finish/re-read) for the "diary" framing. `design/library/design.json` brief updated.
- **L10** (T5 evidence): Bun as package manager and runtime (`bun.lock`, scripts via `bun --bun`), `package-lock.json` removed. AGENTS.md deleted; `next.config.ts` sets `agentRules: false` and `experimental.agentUpgrade: false`, and a 25 s `bun run dev` no longer re-creates it. Tagline replaced by "A personal log of the books you own and read." in page/layout and the Spanish equivalent in README. Parent reran: lint 0, build 0 (Bun runtime), tsc 0. Not run: `bun run start`, migration against a real database.
- **L11** (user, verbatim): "agrega mas direcciones visuales". Keep 01–03 untouched; add 04–06 that differ in structure from them and from each other.
- **L12** (T6 evidence): added `04-journal.html` (Journal: dated log + covers, cross-highlight), `05-by-status.html` (By status: Reading band, then Pending and Finished masonries), `06-wall-and-panel.html` (Wall + detail: dense wall, status strip, detail dialog with status control). Only product fields used. Worker: script syntax checks, no external URLs, headless shots at 1440/390 plus panel-open, empty and highlight variants; parent reviewed the 1440 shots. Not run: real click/keyboard interaction.
- **L13** (user, verbatim): "la q mas m gusta es la 01, aunque habri q mejorarla y m gustaria agregarle lo de by status tambien". Answers: by status = "Banda 'Reading' arriba + grilla cronológica"; improvements = "Pies de tapa más livianos", "Pulir filtros y cabecera". Parent decision: the grid below excludes reading books (no duplicate covers); status filter Reading shows only the band, Pending/Finished only the grid. Built as new artboard 07; 01 kept.
- **L14** (T7 evidence): `07-gallery-reading.html` "Gallery + Reading": 01 base, tinted "Reading · N" band with large covers, "Library · N" grid of non-reading books, captions = title + author with SVG status icon and a Digital tag only when digital, pill segmented filters on one toolbar row with live count. Worker shots at 1440/390 plus Pending, Reading-only and no-results variants; parent reviewed 1440 and 390. Known limits: band leaves empty space at 1440 with only 3 books; mobile status-row fade not recomputed on resize. Not run: real click/keyboard interaction.
- **L15** (user, verbatim): "bien m gusta" — about `07-gallery-reading.html`: chosen direction; 01–06 remain as alternatives. Next step agreed earlier: turn it into the design system, then auth.
- **L16** (T8 evidence): tokens from 07 in `src/app/globals.css` (`@theme`: 7 colors, serif/sans system stacks, 13 text sizes, spacing s1–s8, 3 radii, 2 shadows, 2 durations + 2 easings), Geist fonts and dark mode removed, placeholder page uses tokens. `design/system.md` (39 token rows + component rules) and `design/system.html`. Parent reran: lint 0, build 0, tsc 0; reviewed the system board shot. Worker self-check: system.html colors = the 7 tokens; mono used only for token labels on the board.
