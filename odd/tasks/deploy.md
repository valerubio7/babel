# Babel — deploy on Dokploy

Step 7 of the build order in `docs/architecture.md`: "Deploy en Dokploy (Dockerfile, Postgres, volumen de portadas, backups)." Prepare everything that lives in the repo, prove the image works locally, write the Dokploy guide, then deliver the code to GitHub `main`.
Branch: `feat/deploy` (stacked on `feat/book-detail`). Risk: item 5 (delivery/environment): independent verify, native review.

## Specs

- **S1 — Scope.** User: "dale" — reply to "¿Lo arrancamos?" about step 7: "Dockerfile, Postgres, el volumen de portadas, los backups, `BETTER_AUTH_URL` con https y los límites de Traefik que dejamos documentados."
- **S2 — Topology.** User: "App con Dockerfile + Postgres de Dokploy" — Babel as a Dokploy Application built from GitHub with a Dockerfile; Postgres as a Dokploy database service (with its backups).
- **S3 — Domain.** User: "Todavía no" — use a placeholder domain; everything must work once the real one is set.
- **S4 — Delivery.** User: "Pushear la cadena y llevar todo a main" — push the 8+ stacked branches and open one PR of the top branch against `main`; the user merges. Dokploy deploys from `main`.
- **S5 — Rules already decided.** docs/architecture.md "Deploy en Dokploy", "Chequeo de deploy: proxy" (x-real-ip from Traefik), "Chequeo de deploy: límite de cuerpo" (Traefik buffering on /sign-in, /sign-up and anonymous /library POSTs), env vars (DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL https, COVERS_DIR on a persistent volume), migrations before the new version starts, backups of the database and the covers volume.

## Tasks

- [x] T1 — S1, S2, S3, S5 — Dockerfile, .dockerignore, production migration command, local image proof, `docs/deploy.md` (Spanish Dokploy guide) — worker (Risk: item 5) — commit: see L5
- [x] T2 — S1, S5 — independent verification — gentle-ai-verify — commit: none
- [ ] T3 — S4 — push the branch chain and open the PR to `main` — parent — commit: none

## Log

- **L1** (user, verbatim): "dale" — to start step 7.
- **L2** (user answers): Dokploy "App con Dockerfile + Postgres de Dokploy"; domain "Todavía no"; delivery "Pushear la cadena y llevar todo a main". GitHub remote: `https://github.com/valerubio7/babel.git`; `main` locally has no commits.
- **L3** (T1 evidence): Dockerfile (oven/bun:1.4.2-debian, deps/build/prod-deps/runner; full app, not standalone, because migrations need drizzle-orm/postgres; build-only fake env inline on the build RUN; non-root `bun`, `/data/covers` volume, CMD migrate then `exec bun --bun next start`), `.dockerignore`, `scripts/migrate.ts` + `db:migrate:prod`, `docs/deploy.md`, README and architecture pointers. Worker proof: image 1.27 GB, no credentials in history/env, 8 tables on a fresh DB, sign-up + uploaded cover served, persists across restart, bad DB password → exit 1.
- **L4** (T2 verify): image/runtime pass (no credentials anywhere, context excludes, migrations idempotent, bad DB → exit 1, uid 1000, cover persists across `docker rm`, SIGTERM stop 287 ms, logs clean). Blocking doc errors: deploy.md:119 quotes a non-existent log line; :126 wrong cookie name (`__Secure-better-auth.session_token` under https); :13/:108 claim Dokploy keeps the old version on failed migration without the needed health check + rollback config (image has no curl/wget); :130 wrong rollback menu (Deployments → Rollback Settings, needs a registry). Should-fix: missing auth key / http URL doesn't fail at start (Ready, then 500s); migration failure prints only the query, not the cause (migrate.ts:17); postgres:18 data dir moved — Dokploy volume mount may break. Notes: dev tools in the prod image; .next/cache shipped; .dockerignore patterns root-only; wording; stray `;` in migrate.ts comment. Sent back to the T1 worker.
- **L5** (verify fixes + commit): docs quote both real log lines (app `No x-real-ip header on a sign-in/sign-up request` and Better Auth's shared-bucket line) and the `__Secure-better-auth.session_token` cookie; failed-migration behavior stated honestly with an optional Swarm health check + Update Config section ("verify in your version"); Dockerfile `HEALTHCHECK` via `bun -e fetch(...)`; rollback under Deployments → Rollback Settings (needs a registry); `src/lib/auth-config.ts` (`readAuthConfig`) shared by auth.ts and scripts/migrate.ts so a bad auth config exits 1 before `next start`; migration errors print `<code> - <message>`; postgres:18 with a volume at /var/lib/postgresql/data exits 1 (data dir moved) → guide recommends postgres:17 in Dokploy; `.dockerignore` patterns at any depth; `.next/cache` excluded (1.13 GB image). Tests `tests/deploy-config.test.ts` (10; docs tests RED before the doc fix). Parent reran: build 0, test 252/252, lint 0, tsc 0. Commit: `feat: add the Docker image and the Dokploy deploy guide`.
