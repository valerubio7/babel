# Babel — auth

Step 2 of the build order in `docs/architecture.md`: email + password accounts with Better Auth, sign-in and sign-up pages, protected app routes.
Branch: `feat/auth` (stacked on `feat/foundation`). Delivery strategy: `ask-on-risk`. Forecast: ~550 authored lines. T2 is high risk (item 2, security): own commit, independent verify, native review.

## Specs

- **S1 — Scope.** User approved ("dale sigamos") the proposal: "el login con Better Auth, email y contraseña, una página de inicio de sesión y las rutas de la app protegidas".
- **S2 — Accounts.** `docs/product.md`, flow 1: "Registrarse / iniciar sesión. Email y contraseña." Anyone can sign up (public deploy, `docs/product.md` "Para quién es").
- **S3 — Isolation.** `docs/architecture.md`, security rule 1: "Toda consulta se filtra por el usuario de la sesión. `queries.ts` y `actions.ts` leen el `userId` de la sesión, nunca del input." `book.user_id` and `author.user_id` get their foreign key to the Better Auth `user` table in this step (comment in `src/db/schema.ts`).
- **S4 — Protected routes.** The `(app)` route group (`/library` and below) requires a session; without one the request goes to `/sign-in`. A signed-in user who opens `/sign-in` or `/sign-up` goes to `/library`.
- **S5 — Local database.** User chose "compose.yaml en el repo (recomendado)": `compose.yaml` with Postgres 18 on port 5433 and its own volume; `docker compose up -d` starts it.
- **S6 — Secrets.** Agents cannot write `.env*` files (Gentle safety policy); the user adds `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` to `.env.example` and `.env.local`.

## Tasks

- [x] T1 — S5 — `compose.yaml`, `babel` + `babel_test` databases, README setup — inline — commit: this commit (chore: add local Postgres via compose)
- [ ] T2 — S1–S4, S6 — Better Auth config, auth tables + FKs + migration, `/api/auth/[...all]`, sign-in/sign-up pages, protected `(app)` layout with `/library` placeholder and sign-out, tests — worker (Risk: item 2) — commit: _pending_
- [ ] T3 — S1–S4 — independent verification of T2 — gentle-ai-verify — commit: none

## Log

- **L1** (user, verbatim): "dale sigamos" — reply to: "Siguiente paso: el login con Better Auth, email y contraseña, una página de inicio de sesión y las rutas de la app protegidas. ¿Arranco?"
- **L2** (user, verbatim): local database choice "compose.yaml en el repo (recomendado)". Port 5432 on this machine belongs to another project's Postgres (`kyp-platform-postgres-1`); it must not be touched.
- **L3** (T1 evidence): `docker compose up -d --wait` healthy; `babel_test` created; foundation migration applied to `babel` (tables author, book, book_author).
