import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ActionForm } from "../../../../components/action-form.tsx";
import { formatBaseUnits, formatCents } from "../../../../core/money.ts";
import { getOrder } from "../../../../core/orders.ts";
import { requireAdmin } from "../../../../server/admin-auth.ts";
import { getCtx } from "../../../../server/ctx.ts";
import { acceptAction, cancelAction, deliverAction, processAction, rejectAction, shipAction } from "../../actions.ts";

export const metadata: Metadata = { title: "Order" };

const stamp = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace("T", " ") + " UTC";

export default async function AdminOrder({ params }: PageProps<"/admin/orders/[id]">) {
  await connection();
  await requireAdmin();
  const { id } = await params;
  const ctx = getCtx();
  const o = getOrder(ctx, id);
  if (!o) notFound();

  const items = ctx.db.prepare("SELECT name, sku, qty, unit_cents, line_cents FROM order_items WHERE order_id = ? ORDER BY line").all(id) as { name: string; sku: string; qty: number; unit_cents: number; line_cents: number }[];
  const pay = ctx.db.prepare("SELECT * FROM order_payment WHERE order_id = ?").get(id) as {
    label: string; type: string; details_json: string; coin: string | null; amount_base: string | null; coin_decimals: number | null; price_cents: number | null;
  };
  const ship = ctx.db.prepare("SELECT * FROM order_shipping WHERE order_id = ?").get(id) as {
    name: string; line1: string; line2: string | null; city: string; region: string | null; postal: string | null; country: string; rule_name: string; carrier: string | null; tracking_number: string | null;
  };
  const proofs = ctx.db.prepare("SELECT id, mime, size, sha256, note, status, reason, reviewer_id, created_at FROM payment_proofs WHERE order_id = ? ORDER BY created_at DESC").all(id) as {
    id: string; mime: string; size: number; sha256: string; note: string | null; status: string; reason: string | null; reviewer_id: string | null; created_at: number;
  }[];
  const events = ctx.db.prepare("SELECT kind, from_status, to_status, actor, reason, created_at FROM order_events WHERE order_id = ? ORDER BY id").all(id) as {
    kind: string; from_status: string | null; to_status: string | null; actor: string; reason: string | null; created_at: number;
  }[];
  // The same file uploaded for a different order is worth a second look.
  const reused = new Set(
    (ctx.db.prepare("SELECT DISTINCT p.sha256 FROM payment_proofs p WHERE p.order_id = ? AND EXISTS (SELECT 1 FROM payment_proofs q WHERE q.sha256 = p.sha256 AND q.order_id <> p.order_id)").all(id) as { sha256: string }[]).map((r) => r.sha256),
  );
  const money = (c: number) => formatCents(c, o.currency);
  const expected = pay.type === "crypto" && pay.amount_base && pay.coin_decimals != null ? `${formatBaseUnits(pay.amount_base, pay.coin_decimals)} ${pay.coin}` : money(o.total_cents);
  const details = Object.entries(JSON.parse(pay.details_json) as Record<string, string>);
  const live = o.status;

  return (
    <>
      <h1>
        Order {o.number} <span className={`pill ${o.status}`}>{o.status.replace("_", " ")}</span>
      </h1>
      <p className="muted">
        {o.email} · placed {stamp(o.created_at)} · pay by {stamp(o.pay_deadline_at)}
        {o.stock_short === 1 && live === "PAYMENT_SUBMITTED" ? <span className="warn"> · stock is short for a line</span> : null}
        {o.backorder === 1 ? <span className="warn"> · BACKORDER: paid but stock ran out</span> : null}
      </p>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Expected payment (frozen at checkout)</h2>
        <p><strong>{expected}</strong> via {pay.label}{pay.type === "crypto" && pay.price_cents ? ` at ${money(pay.price_cents)} per ${pay.coin}` : ""}</p>
        <table><tbody>{details.map(([k, v]) => <tr key={k}><th scope="row" style={{ textTransform: "capitalize" }}>{k}</th><td className="mono">{v}</td></tr>)}</tbody></table>
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Payment proofs</h2>
        {proofs.length === 0 && <p className="muted">None uploaded.</p>}
        {proofs.map((p) => (
          <div key={p.id} className="card stack">
            <div className="row">
              <span className={`pill ${p.status === "accepted" ? "PAID" : p.status === "rejected" ? "CANCELLED" : "PAYMENT_SUBMITTED"}`}>{p.status}</span>
              <span className="muted">{stamp(p.created_at)} · {p.mime} · {(p.size / 1024).toFixed(0)} KB</span>
              <a href={`/order/${o.id}/proof/${p.id}/`} target="_blank" rel="noopener noreferrer">Open</a>
            </div>
            {reused.has(p.sha256) && <p className="warn" style={{ margin: 0 }}>WARNING: this exact file was also uploaded for another order.</p>}
            {p.note && <p style={{ margin: 0 }}>Customer note: {p.note}</p>}
            {p.reason && <p className="muted" style={{ margin: 0 }}>Reason: {p.reason}{p.reviewer_id ? ` (${p.reviewer_id})` : ""}</p>}
            {p.mime.startsWith("image/") && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/order/${o.id}/proof/${p.id}/`} alt="Payment proof" style={{ maxWidth: "100%", maxHeight: 420, objectFit: "contain" }} />
            )}
          </div>
        ))}
      </section>

      <section className="card stack">
        <h2 style={{ margin: 0 }}>Actions</h2>
        {live === "PAYMENT_SUBMITTED" && (
          <>
            <ActionForm action={acceptAction.bind(null, o.id)} submit={`Accept payment (${expected})`} />
            <ActionForm action={rejectAction.bind(null, o.id)} submit="Reject proof" danger>
              <label>Reason shown to the customer<input name="reason" required minLength={3} maxLength={300} /></label>
            </ActionForm>
          </>
        )}
        {live === "PAID" && <ActionForm action={processAction.bind(null, o.id)} submit="Start processing" />}
        {live === "PROCESSING" && (
          <ActionForm action={shipAction.bind(null, o.id)} submit="Mark shipped">
            <div className="grid2">
              <label>Carrier<input name="carrier" required maxLength={60} /></label>
              <label>Tracking number<input name="tracking" required maxLength={80} /></label>
            </div>
            <label>Tracking link (optional)<input name="url" type="url" placeholder="https://" /></label>
          </ActionForm>
        )}
        {live === "SHIPPED" && <ActionForm action={deliverAction.bind(null, o.id)} submit="Mark delivered" />}
        {(live === "PENDING_PAYMENT" || live === "PAYMENT_SUBMITTED" || live === "PAID" || live === "PROCESSING") && (
          <ActionForm action={cancelAction.bind(null, o.id)} submit="Cancel order" danger>
            <label>Reason<input name="reason" required minLength={3} maxLength={300} /></label>
            {(live === "PAID" || live === "PROCESSING") && <label>How the refund is handled (required, paid order)<input name="refund" required maxLength={300} /></label>}
          </ActionForm>
        )}
        {(live === "DELIVERED" || live === "CANCELLED") && <p className="muted" style={{ margin: 0 }}>No further actions.</p>}
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Items</h2>
        <table>
          <thead><tr><th>Item</th><th>SKU</th><th>Qty</th><th>Total</th></tr></thead>
          <tbody>
            {items.map((i) => <tr key={i.sku}><td>{i.name}</td><td>{i.sku}</td><td>{i.qty}</td><td>{money(i.line_cents)}</td></tr>)}
            <tr><td colSpan={3}>Shipping ({ship.rule_name})</td><td>{money(o.shipping_cents)}</td></tr>
            <tr><th colSpan={3}>Total</th><th>{money(o.total_cents)}</th></tr>
          </tbody>
        </table>
        <p className="muted">{ship.name}, {ship.line1}{ship.line2 ? `, ${ship.line2}` : ""}, {ship.city}{ship.region ? `, ${ship.region}` : ""} {ship.postal ?? ""} {ship.country}
          {ship.tracking_number ? ` · ${ship.carrier} ${ship.tracking_number}` : ""}</p>
      </section>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>History</h2>
        <table>
          <tbody>
            {events.map((e, i) => (
              <tr key={i}>
                <td className="muted">{stamp(e.created_at)}</td>
                <td>{e.kind === "transition" ? `${e.from_status ?? "—"} → ${e.to_status}` : e.kind}</td>
                <td>{e.actor}</td>
                <td className="muted">{e.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
