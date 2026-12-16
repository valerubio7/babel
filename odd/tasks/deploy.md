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

- [ ] T1 — S1, S2, S3, S5 — Dockerfile, .dockerignore, production migration command, local image proof, `docs/deploy.md` (Spanish Dokploy guide) — worker (Risk: item 5) — commit: _pending_
- [ ] T2 — S1, S5 — independent verification — gentle-ai-verify — commit: none
- [ ] T3 — S4 — push the branch chain and open the PR to `main` — parent — commit: none

## Log

- **L1** (user, verbatim): "dale" — to start step 7.
- **L2** (user answers): Dokploy "App con Dockerfile + Postgres de Dokploy"; domain "Todavía no"; delivery "Pushear la cadena y llevar todo a main". GitHub remote: `https://github.com/valerubio7/babel.git`; `main` locally has no commits.
