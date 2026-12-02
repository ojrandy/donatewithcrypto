import { desc } from "drizzle-orm";
import { getAdmin } from "@/lib/session";
import { getDb, schema } from "@/lib/db";

// Neutralize spreadsheet formula injection and quote every cell.
const cell = (v: unknown) => {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};
const csv = (rows: Record<string, unknown>[]) => {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  return [cols.map(cell).join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\r\n");
};

export async function GET(_req: Request, { params }: RouteContext<"/admin/export/[kind]">) {
  if (!(await getAdmin())) return new Response("Unauthorized", { status: 401 });
  const { kind } = await params;
  const db = await getDb();
  let rows: Record<string, unknown>[];
  if (kind === "donations") {
    rows = await db.select().from(schema.donations).orderBy(desc(schema.donations.createdAt));
  } else if (kind === "messages") {
    rows = await db.select().from(schema.messages).orderBy(desc(schema.messages.createdAt));
  } else if (kind === "applications") {
    rows = await db.select().from(schema.applications).orderBy(desc(schema.applications.createdAt));
  } else if (kind === "subscribers") {
    rows = await db.select().from(schema.subscribers).orderBy(desc(schema.subscribers.createdAt));
  } else {
    return new Response("Not found", { status: 404 });
  }
  const date = new Date().toISOString().slice(0, 10);
  return new Response("﻿" + csv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="donatewithcrypto-${kind}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
