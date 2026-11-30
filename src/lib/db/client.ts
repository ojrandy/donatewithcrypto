import * as schema from "./schema";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

export type DB = PgDatabase<PgQueryResultHKT, typeof schema>;

/**
 * Production: DATABASE_URL (any Postgres — Neon, Supabase, RDS, a VPS).
 * Local dev with no DATABASE_URL: an embedded PGlite database in ./.data/pglite,
 * so the project runs with zero setup. (PGlite allows one process at a time:
 * stop `next dev` before running db scripts.)
 */
export async function createDb(): Promise<{ db: DB; kind: "postgres" | "pglite"; close: () => Promise<void> }> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const postgres = (await import("postgres")).default;
    const client = postgres(url, { max: 5, prepare: false });
    return { db: drizzle(client, { schema }) as unknown as DB, kind: "postgres", close: () => client.end() };
  }
  const { drizzle } = await import("drizzle-orm/pglite");
  const { PGlite } = await import("@electric-sql/pglite");
  const dir = process.env.PGLITE_DIR ?? "./.data/pglite";
  (await import("node:fs")).mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  return { db: drizzle(client, { schema }) as unknown as DB, kind: "pglite", close: () => client.close() };
}

export { schema };
