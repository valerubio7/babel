# Babel

Una biblioteca que se siente como una colección curada, no como una planilla. Ver [docs/product.md](docs/product.md) y [docs/architecture.md](docs/architecture.md).

## Requisitos

Node, npm y una base de datos Postgres.

## Instalación

```bash
npm install
cp .env.example .env.local   # luego completá DATABASE_URL
npm run db:migrate
npm run dev
```

## Scripts

- `npm run dev` — servidor de desarrollo
- `npm run build` — build de producción
- `npm run start` — ejecuta el build de producción
- `npm run lint` — ESLint
- `npm run db:generate` — genera una migración SQL desde `src/db/schema.ts`
- `npm run db:migrate` — aplica las migraciones sobre `DATABASE_URL`
