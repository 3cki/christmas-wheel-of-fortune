import "server-only";
import postgres from "postgres";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

type Db = PostgresJsDatabase<typeof schema>;

// One client per server instance, reused across hot reloads in dev.
const globalForDb = globalThis as unknown as { __wheelDb?: Db };

export function getDb(): Db {
  if (globalForDb.__wheelDb) return globalForDb.__wheelDb;

  const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Add a Postgres database (e.g. Neon) and set DATABASE_URL."
    );
  }

  // prepare: false keeps it working behind a transaction pooler (Neon's
  // pooled URL); max stays small since serverless instances are many.
  const client = postgres(url, { prepare: false, max: 5 });
  globalForDb.__wheelDb = drizzle(client, { schema });
  return globalForDb.__wheelDb;
}

export { schema };
