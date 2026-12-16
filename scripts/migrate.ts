// Production start step: checks the auth config, then applies the migrations. DATABASE_URL and the auth variables come from
// the environment (no drizzle-kit, no env-file loading by us); any failure exits non-zero so the container never reaches `next start`.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { readAuthConfig } from "../src/lib/auth-config";

try {
  readAuthConfig();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const client = postgres(url, { max: 1, onnotice: () => {} }); // "already exists, skipping" notices are noise
try {
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  console.log("Migrations applied.");
} catch (error) {
  // Drizzle wraps the driver error and prints the query; the cause (code + message) says why. Neither carries the connection string.
  const cause = ((error as { cause?: unknown }).cause ?? error) as { code?: string; message?: string };
  console.error(`Migration failed: ${cause.code ?? "unknown"}${cause.message ? ` - ${cause.message}` : ""}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
