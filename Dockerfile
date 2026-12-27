# syntax=docker/dockerfile:1
# Full app (not `output: "standalone"`): the start command also needs drizzle-orm/postgres to run migrations,
# and the app is tested with `bun --bun next start`. Production dependencies only in the final image.
FROM oven/bun:1.4.2-debian AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

FROM deps AS build
COPY . .
# Build-only placeholders, set for this one command so they exist only in this stage (never in the final image).
# src/lib/auth.ts and src/db/index.ts throw at import without them; nothing connects to the database during the build.
RUN DATABASE_URL=postgres://build:build@localhost:5432/build \
    BETTER_AUTH_SECRET=build-only-placeholder-not-a-secret \
    BETTER_AUTH_URL=https://build.invalid \
    GOOGLE_CLIENT_ID=build-only-placeholder \
    GOOGLE_CLIENT_SECRET=build-only-placeholder-not-a-secret \
    bun run build

FROM oven/bun:1.4.2-debian AS prod-deps
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

FROM oven/bun:1.4.2-debian AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 COVERS_DIR=/data/covers
COPY --from=prod-deps --chown=bun:bun /app/node_modules ./node_modules
# .next/cache is Turbopack's build cache (~70 MB), not needed to run.
COPY --from=build --chown=bun:bun --exclude=cache /app/.next ./.next
COPY --from=build --chown=bun:bun /app/public ./public
COPY --chown=bun:bun package.json next.config.ts tsconfig.json ./
COPY --chown=bun:bun drizzle ./drizzle
COPY --chown=bun:bun scripts/migrate.ts ./scripts/migrate.ts
COPY --chown=bun:bun src/lib/auth-config.ts ./src/lib/auth-config.ts
RUN mkdir -p /data/covers && chown bun:bun /data/covers
VOLUME /data/covers
USER bun
EXPOSE 3000
# No curl/wget in the image: the health check uses Bun itself. Swarm (Dokploy) uses it to decide whether a new version is up.
# start-period covers migrations, which run before the server listens: failures inside it don't count.
HEALTHCHECK --interval=15s --timeout=5s --start-period=300s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:3000/sign-in').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
# Migrate first (it also validates the auth variables); if it fails the container exits non-zero and never starts the server.
CMD ["sh", "-c", "bun run db:migrate:prod && exec bun --bun next start"]
