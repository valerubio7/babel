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

- **S7 — Review follow-ups.** User: "corregi" — fix the advisory findings of the native review (L7), except R1-signup-enumeration, which is documented as an accepted risk until email verification exists.

## Tasks

- [x] T1 — S5 — `compose.yaml`, `babel` + `babel_test` databases, README setup — inline — commit: this commit (chore: add local Postgres via compose)
- [x] T2 — S1–S4, S6 — Better Auth config, auth tables + FKs + migration, `/api/auth/[...all]`, sign-in/sign-up pages, protected `(app)` layout with `/library` placeholder and sign-out, tests — worker (Risk: item 2) — commit: this commit (feat: add email and password auth with Better Auth)
- [x] T3 — S1–S4 — independent verification of T2 — gentle-ai-verify — commit: none

- [x] T4 — S7 — fix R1-insecure-cookie-default, R1-xff-ratelimit-key, R4-ratelimit-shared-counter, R4-signout-unhandled, R4-proxy-db-failure, R4-home-db-dependency, R3-signup-form-success-unproved, R3-rate-limit-test-wallclock; document R1-signup-enumeration — worker (Risk: item 2) — commit: this commit (fix: harden auth after review)
- [x] T5 — S7 — independent verification of T4 — gentle-ai-verify — commit: none

## Log

- **L1** (user, verbatim): "dale sigamos" — reply to: "Siguiente paso: el login con Better Auth, email y contraseña, una página de inicio de sesión y las rutas de la app protegidas. ¿Arranco?"
- **L2** (user, verbatim): local database choice "compose.yaml en el repo (recomendado)". Port 5432 on this machine belongs to another project's Postgres (`kyp-platform-postgres-1`); it must not be touched.
- **L3** (T1 evidence): `docker compose up -d --wait` healthy; `babel_test` created; foundation migration applied to `babel` (tables author, book, book_author).
- **L4** (T2 evidence): worker built Better Auth 1.7.30 login (Drizzle adapter, email+password, nextCookies), auth tables + FKs (`drizzle/0001_*`), `/api/auth/[...all]`, `(auth)` sign-in/sign-up Server Action forms, `(app)` guard + `/library`, `src/proxy.ts` (needed: layout `redirect()` under cacheComponents streams a 200 with client redirect; proxy gives a real 307; layout/page guards remain). RED: 7 fail "Cannot find module '../src/lib/auth'"; GREEN 13/13. Parent reran: build 0, test 13/13, lint 0, tsc 0.
- **L5** (T3 verify): S1–S4 pass, S6 pass except the env example file, unreadable by agents. Browser flows (Playwright, JS on/off, keyboard) pass. Should-fix: Server Actions call `auth.api.*` directly and bypass Better Auth's rate limiter (12 wrong passwords via the form never throttled; HTTP endpoint 429 after 3/10 s). Notes: Secure cookie only when BETTER_AUTH_URL is https; proxy matcher only covers /library, /sign-in, /sign-up; dead INVALID_EMAIL mapping; empty name accepted server-side. Test gaps listed. Sent back to the T2 worker with test-first regression for the rate limit.
- **L6** (T2 fix evidence): forms now call `auth.handler` in-process (forwarding `x-forwarded-for`, copying Set-Cookie) so Better Auth's rate limit (3/10 s) applies; 429 shows "Too many attempts. Try again in a moment."; server-side blank-name rejection; VALIDATION_ERROR mapped. Test server runs with NODE_ENV=production (bun test sets NODE_ENV=test, which disables rate limit and origin checks). RED: 3 fail (4th attempt got 303 = session issued). GREEN 23/23. Parent reran: build 0, test 23/23 (83 expects), lint 0, tsc 0. Limits: in-memory rate limit store (single container); without an IP header all requests share one counter; Traefik must not pass through client-sent x-forwarded-for.
- **L7** (native review of `4b8e270`, base `6a08b65`): escalated item 2; lenses risk, resilience, reliability; 3 reviewer runs; outcome approved, acknowledged, authority burned (lineage `review-e1e644c4435b5687`). Non-blocking advisory findings (later work): R1-insecure-cookie-default (src/lib/auth.ts:17), R1-signup-enumeration (actions.ts:12), R1-xff-ratelimit-key (actions.ts:27-36), R3-rate-limit-test-wallclock (tests/routes.test.ts:119), R3-signup-form-success-unproved (tests/routes.test.ts:126-135), R4-home-db-dependency (src/app/page.tsx:8-9), R4-proxy-db-failure (src/proxy.ts:7), R4-ratelimit-shared-counter (actions.ts:27), R4-signout-unhandled (src/app/(app)/library/actions.ts:8).
- **L8** (user, verbatim): "corregi" — reply to the proposal to fix the review findings. Parent decision: R1-signup-enumeration is accepted and documented (needs email verification to fix).
- **L9** (T4 evidence): BETTER_AUTH_URL required (https in production except localhost/127.0.0.1), no Host fallback; rate limit keyed on `x-real-ip` for API and forms, DB storage (`drizzle/0002_sad_pride.sql`, table `rate_limit`), one error log per process when the IP header is missing; sign-out failure still ends at /sign-in; DB-down: proxy/getSession treat lookup errors as signed out; new tests (config, db-down, signout, form sign-up/sign-out, unique IPs, no long sleeps); docs: "Riesgos aceptados" (sign-up enumeration) and proxy deploy check.
- **L10** (T5 verify): 7/9 fixed, 2 partial, no blockers. Traefik premise checked against `pkg/middlewares/forwardedheaders/forwarded_header.go`: for untrusted peers it deletes client X-Real-Ip/X-Forwarded-* and sets X-Real-Ip to the TCP peer; unsafe with `forwardedHeaders.insecure`, a trusted front proxy that does not overwrite X-Real-Ip, an untrusted CDN in front (shared bucket), or direct container access. Should-fix 1: session token in logs (DB error message carries query params). Should-fix 2: fallback cookie delete without Secure is ignored for `__Secure-` cookies. Parent fixed both inline test-first: RED 3 fail (token in logged output; no expiring Set-Cookie with Better Auth's attributes), GREEN; `errorSummary()` logs only the error code/name. Parent reran: tsc 0, build 0, test 37/37 (134 expects), lint 0.
