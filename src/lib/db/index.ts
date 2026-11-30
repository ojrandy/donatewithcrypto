import "server-only";
import { createDb, type DB } from "./client";

export type { DB };
export * as schema from "./schema";

// One connection per process, keyed by DATABASE_URL so editing .env.local in dev
// switches databases without a server restart.
const g = globalThis as unknown as { __dcDb?: { key: string; db: Promise<DB> } };

export function getDb(): Promise<DB> {
  const key = process.env.DATABASE_URL ?? `pglite:${process.env.PGLITE_DIR ?? "./.data/pglite"}`;
  if (g.__dcDb?.key !== key) {
    const db = createDb().then((c) => c.db);
    // Don't cache a failed connection — retry on the next request.
    db.catch(() => {
      if (g.__dcDb?.db === db) g.__dcDb = undefined;
    });
    g.__dcDb = { key, db };
  }
  return g.__dcDb.db;
}
