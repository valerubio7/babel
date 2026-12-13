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

- [ ] T1 — S1–S6, S7(doc) — product + architecture docs in `docs/` — inline — commit: _pending_
- [ ] T2 — S1–S3, S7(mockups) — 3 visual directions of the library screen in `design/library/` — inline — commit: _pending_
- [ ] T3 — S3, S6, S7(scaffold) — Next.js scaffold, Drizzle schema, builds and lints — inline — commit: _pending_

## Log

- **L1** (user, original request): "Qué es este proyecto — Babel es una aplicación web para registrar los libros que tenés, con una idea central: que la biblioteca se sienta como una colección curada, no una planilla. Las portadas son el elemento principal y viven en una grilla masonry donde cada tarjeta conserva la proporción real de su tapa, generando una composición editorial. Cada libro guarda: título, uno o más autores, portada, estado de lectura (pending / reading / finished), formato (physical / digital) y fecha de registro. ayudame a armar el design, la arquitectura y definir la idea"
- **L2** (user answers): audience = S4; covers = S5; deliverables = S7; stack = asked for a detailed explanation of each option.
- **L3** (decision): after the comparison (Next.js / SvelteKit / Astro; separate API+SPA discarded), the user chose **Next.js**. Shared stack: Drizzle + Postgres (Neon) + Better Auth + Cloudflare R2.
