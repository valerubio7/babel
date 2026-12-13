# Babel — foundation

Define the product idea, the architecture and the visual direction of Babel, and leave a runnable Next.js scaffold.
Branch: `feat/foundation`. Delivery strategy: `ask-on-risk`. Forecast: ~400 authored lines in docs + ~900 in design artboards (generated scaffold excluded).

## Specs

- **S1 — Idea.** "Babel es una aplicación web para registrar los libros que tenés, con una idea central: que la biblioteca se sienta como una colección curada, no una planilla."
- **S2 — Grid.** "Las portadas son el elemento principal y viven en una grilla masonry donde cada tarjeta conserva la proporción real de su tapa, generando una composición editorial."
- **S3 — Book data.** "Cada libro guarda: título, uno o más autores, portada, estado de lectura (pending / reading / finished), formato (physical / digital) y fecha de registro."
- **S4 — Audience.** "es para una necesidad perosnal pero la voy a desplegar en internet para q la gente le interese pueda usarla"
- **S5 — Covers.** "Búsqueda + fallback manual" — search by title/ISBN in Open Library/Google Books; if not found, upload the image.
- **S6 — Stack.** "Next.js" (chosen over SvelteKit and Astro after the comparison).
- **S7 — Deliverables.** "Documento de idea + arquitectura", "Direcciones visuales (mockups HTML)", "Scaffold inicial del proyecto" — "Estructura base corriendo, sin features todavía."

## Tasks

- [x] T1 — S1–S6, S7(doc) — product + architecture docs in `docs/` — inline — commit: `2eb5b8a`
- [x] T2 — S1–S3, S7(mockups) — 3 visual directions of the library screen in `design/library/` — inline — commit: `f4ff651`
- [x] T3 — S3, S6, S7(scaffold) — Next.js scaffold, Drizzle schema, builds and lints — worker — commit: see L7

## Log

- **L1** (user, original request): "Qué es este proyecto — Babel es una aplicación web para registrar los libros que tenés, con una idea central: que la biblioteca se sienta como una colección curada, no una planilla. Las portadas son el elemento principal y viven en una grilla masonry donde cada tarjeta conserva la proporción real de su tapa, generando una composición editorial. Cada libro guarda: título, uno o más autores, portada, estado de lectura (pending / reading / finished), formato (physical / digital) y fecha de registro. ayudame a armar el design, la arquitectura y definir la idea"
- **L2** (user answers): audience = S4; covers = S5; deliverables = S7; stack = asked for a detailed explanation of each option.
- **L3** (decision): after the comparison (Next.js / SvelteKit / Astro; separate API+SPA discarded), the user chose **Next.js**. Shared stack: Drizzle + Postgres (Neon) + Better Auth + Cloudflare R2.
- **L4** (T1 evidence): `docs/product.md`, `docs/architecture.md`. Export and Google sign-in moved to "Candidates after the MVP" (not requested). RDD assess unavailable for the root commit (no base to compare against).
- **L5** (T2 design): `design/library/` with 3 artboards: `01-gallery.html` (Gallery), `02-editorial.html` (Editorial), `03-reading-room.html` (Reading room). Shared masonry: shortest-column-first, absolute transforms, chronological DOM order. Verified by headless Chromium screenshots at 1440 and 390 px; fixed a cover padding bug (`cqi` on the container itself) and the mobile dock overflow.
- **L6** (user): "la docu en espanol porfa" — project documentation (`docs/`, `README.md`) is written in Spanish from now on; code, identifiers and commit messages stay in English. `docs/product.md` and `docs/architecture.md` translated; T3 worker told to write README.md in Spanish.
- **L7** (T3 evidence): Next.js 16.5.1, React 19.3.1, Tailwind 4.3.3, drizzle-orm 0.45, drizzle-kit 0.31, postgres.js 4.3. First migration `drizzle/0000_*.sql` with both enums, 3 tables, unique(user_id,name), cascade FKs, index (user_id, created_at). Parent reran: lint 0, build 0, tsc 0. Parent fix: `drizzle.config.ts` loads `.env.local` via `@next/env` (drizzle-kit does not read it). Blocked: `.env.example` cannot be written by agents (Gentle AI safety policy on `.env*`); the user must create it. Not run: migration against a real database.
