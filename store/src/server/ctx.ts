import { join } from "node:path";
import { openDb } from "../core/db.ts";
import type { Ctx } from "../core/context.ts";

/**
 * The one store context for this process. Cached on globalThis so dev hot reloads reuse the same
 * SQLite handle instead of opening a new one per edit.
 */
const g = globalThis as unknown as { __storeCtx?: Ctx };

function required(name: string, devDefault: string): string {
  const v = process.env[name];
  if (v) return v;
  if (process.env.NODE_ENV === "production") throw new Error(`${name} must be set in production`);
  return devDefault;
}

export function getCtx(): Ctx {
  if (g.__storeCtx) return g.__storeCtx;
  const root = process.cwd();
  g.__storeCtx = {
    db: openDb(process.env.STORE_DB_PATH ?? join(root, ".data", "store.sqlite")),
    now: () => Date.now(),
    config: {
      baseUrl: required("STORE_BASE_URL", "http://localhost:3100").replace(/\/$/, ""),
      privateDir: process.env.STORE_PRIVATE_DIR ?? join(root, "private"),
      storeInbox: required("STORE_INBOX", "store@example.test"),
      tokenKeys: [{ version: 1, secret: required("ORDER_TOKEN_SECRET", "dev-only-order-token-secret-change-me-0123456789") }],
      payWindowDays: 14,
      rejectGraceDays: 3,
    },
  };
  return g.__storeCtx;
}
