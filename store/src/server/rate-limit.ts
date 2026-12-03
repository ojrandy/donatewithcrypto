import { headers } from "next/headers";
import { OrderError } from "../core/context.ts";
import { getCtx } from "./ctx.ts";

/** Fixed-window limiter in SQLite. Keyed by action name + client IP. Throws OrderError("rate_limited"). */
export async function rateLimit(action: string, max: number, windowMs: number): Promise<void> {
  const ip = (await clientIp()) ?? "local";
  const { db, now } = getCtx();
  const t = now();
  const key = `${action}:${ip}`;
  const row = db.prepare("SELECT count, window_start FROM rate_limits WHERE key = ?").get(key) as { count: number; window_start: number } | undefined;
  if (!row || t - row.window_start >= windowMs) {
    db.prepare("INSERT INTO rate_limits (key, count, window_start) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, window_start = excluded.window_start").run(key, t);
    return;
  }
  if (row.count >= max) throw new OrderError("rate_limited", "Too many attempts. Please wait a few minutes and try again.");
  db.prepare("UPDATE rate_limits SET count = count + 1 WHERE key = ?").run(key);
}

export async function clientIp(): Promise<string | null> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? null)?.trim().slice(0, 64) ?? null;
}
