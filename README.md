# Babel

Babel es un registro personal de los libros que tenés y de tus lecturas. Ver [docs/product.md](docs/product.md) y [docs/architecture.md](docs/architecture.md).

## Requisitos

Bun y Docker (para la base de datos local).

## Instalación

```bash
bun install
docker compose up -d          # Postgres 18 en el puerto 5434
cp .env.example .env.local    # luego completá las variables
bun run db:migrate
bun run dev
```

En `.env.local` van `DATABASE_URL`, `BETTER_AUTH_SECRET` (generalo con `openssl rand -base64 32`), `BETTER_AUTH_URL` (`http://localhost:3000`), `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` (cliente OAuth de Google con redirect URI `http://localhost:3000/api/auth/callback/google`, ver [docs/deploy.md](docs/deploy.md) paso 3c) y `COVERS_DIR` (`./data/covers`; la carpeta se crea sola y está en `.gitignore`). `CLIENT_IP_HEADER` es opcional (por defecto `x-real-ip`; `cf-connecting-ip` si se publica con Cloudflare Tunnel, ver [docs/deploy.md](docs/deploy.md)); cualquier otro valor impide arrancar.

La base local queda en `postgres://postgres:postgres@localhost:5434/babel`.

## Deploy

Dokploy con `Dockerfile` y Postgres propio: ver [docs/deploy.md](docs/deploy.md).

## Scripts

- `bun run dev` — servidor de desarrollo
- `bun run build` — build de producción
- `bun run start` — ejecuta el build de producción
- `bun test` — tests contra la base `babel_test` (necesita `bun run build` antes y la base creada: ver «Tests» abajo)
- `bun run lint` — ESLint
- `bun run db:generate` — genera una migración SQL desde `src/db/schema.ts`
- `bun run db:migrate` — aplica las migraciones sobre `DATABASE_URL`
- `bun run db:migrate:prod` — migraciones para producción (`scripts/migrate.ts`: valida las variables de auth y migra con `DATABASE_URL`, sin drizzle-kit; lo corre la imagen al arrancar. Local: Bun carga solo el archivo de entorno que haya en la carpeta)
- `bun run db:seed <email>` — reemplaza los libros de una cuenta ya existente por los 32 libros de ejemplo, con portadas generadas en `COVERS_DIR` (se niega con `NODE_ENV=production` salvo `--force`)

## Tests

La base `babel_test` se crea una sola vez, con el Postgres de `compose.yaml` levantado:

```bash
docker compose exec db createdb -U postgres babel_test
DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5434/babel_test bun run db:migrate
```

Volvé a correr esa migración cuando cambie `drizzle/`. Después: `bun run build && bun test`.
