import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { formatCents } from "../../core/money.ts";
import { ORDER_STATUSES } from "../../core/states.ts";
import { requireAdmin } from "../../server/admin-auth.ts";
import { getCtx } from "../../server/ctx.ts";

export const metadata: Metadata = { title: "Orders" };

type Row = { id: string; number: string; status: string; email: string; total_cents: number; currency: string; created_at: number; stock_short: number; backorder: number; pay_deadline_at: number };

export default async function AdminOrders({ searchParams }: PageProps<"/admin">) {
  await connection();
  await requireAdmin();
  const sp = await searchParams;
  const status = typeof sp.status === "string" && (ORDER_STATUSES as readonly string[]).includes(sp.status) ? sp.status : null;
  const ctx = getCtx();
  const counts = Object.fromEntries((ctx.db.prepare("SELECT status, COUNT(*) n FROM orders GROUP BY status").all() as { status: string; n: number }[]).map((r) => [r.status, r.n]));
  const rows = ctx.db
    .prepare(`SELECT id, number, status, email, total_cents, currency, created_at, stock_short, backorder, pay_deadline_at FROM orders ${status ? "WHERE status = ?" : ""} ORDER BY (status = 'PAYMENT_SUBMITTED') DESC, created_at DESC LIMIT 200`)
    .all(...(status ? [status] : [])) as Row[];

  return (
    <>
      <h1>Orders</h1>
      <p className="row">
        <Link href="/admin/" className={status ? "btn ghost" : "btn"}>All</Link>
        {ORDER_STATUSES.map((s) => (
          <Link key={s} href={`/admin/?status=${s}`} className={status === s ? "btn" : "btn ghost"}>
            {s.replace("_", " ").toLowerCase()} ({counts[s] ?? 0})
          </Link>
        ))}
      </p>
      <div className="card" style={{ overflowX: "auto" }}>
        <table>
          <thead><tr><th>Order</th><th>Status</th><th>Customer</th><th>Total</th><th>Placed</th></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id}>
                <td><Link href={`/admin/orders/${o.id}/`}>{o.number}</Link></td>
                <td>
                  <span className={`pill ${o.status}`}>{o.status.replace("_", " ")}</span>
                  {o.stock_short === 1 && o.status === "PAYMENT_SUBMITTED" ? <span className="warn"> stock short</span> : null}
                  {o.backorder === 1 ? <span className="warn"> backorder</span> : null}
                </td>
                <td>{o.email}</td>
                <td>{formatCents(o.total_cents, o.currency)}</td>
                <td>{new Date(o.created_at).toISOString().slice(0, 16).replace("T", " ")}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="muted">No orders.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
