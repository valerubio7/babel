# Babel

Babel es un registro personal de los libros que tenés y de tus lecturas. Ver [docs/product.md](docs/product.md) y [docs/architecture.md](docs/architecture.md).

## Requisitos

Bun y Docker (para la base de datos local).

## Instalación

```bash
bun install
docker compose up -d          # Postgres 18 en el puerto 5433
cp .env.example .env.local    # luego completá las variables
bun run db:migrate
bun run dev
```

La base local queda en `postgres://postgres:postgres@localhost:5433/babel`.

## Scripts

- `bun run dev` — servidor de desarrollo
- `bun run build` — build de producción
- `bun run start` — ejecuta el build de producción
- `bun run lint` — ESLint
- `bun run db:generate` — genera una migración SQL desde `src/db/schema.ts`
- `bun run db:migrate` — aplica las migraciones sobre `DATABASE_URL`
