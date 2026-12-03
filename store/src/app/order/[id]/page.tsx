import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import QRCode from "qrcode";
import { ActionForm } from "../../../components/action-form.tsx";
import { formatBaseUnits, formatCents } from "../../../core/money.ts";
import { getOrder, verifyOrderAccess } from "../../../core/orders.ts";
import { currentAdmin } from "../../../server/admin-auth.ts";
import { getCtx } from "../../../server/ctx.ts";
import { uploadProofAction } from "../../actions.ts";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

type Pay = { type: string; label: string; instructions: string; details_json: string; coin: string | null; amount_base: string | null; coin_decimals: number | null; price_cents: number | null; price_at: number | null };

const when = (ms: number) => new Date(ms).toUTCString().replace(" GMT", " UTC");

export default async function OrderPage({ params, searchParams }: PageProps<"/order/[id]">) {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const token = typeof sp.t === "string" ? sp.t : null;
  const ctx = getCtx();
  // The same 404 for "no such order" and "wrong link", so ids can't be probed.
  if (!(verifyOrderAccess(ctx, id, token) || (await currentAdmin()))) notFound();
  const o = getOrder(ctx, id);
  if (!o) notFound();

  const items = ctx.db.prepare("SELECT name, qty, unit_cents, line_cents FROM order_items WHERE order_id = ? ORDER BY line").all(id) as { name: string; qty: number; unit_cents: number; line_cents: number }[];
  const pay = ctx.db.prepare("SELECT * FROM order_payment WHERE order_id = ?").get(id) as Pay;
  const ship = ctx.db.prepare("SELECT * FROM order_shipping WHERE order_id = ?").get(id) as {
    name: string; line1: string; line2: string | null; city: string; region: string | null; postal: string | null; country: string; rule_name: string; carrier: string | null; tracking_number: string | null; tracking_url: string | null;
  };
  const proofs = ctx.db.prepare("SELECT id, status, reason, created_at FROM payment_proofs WHERE order_id = ? ORDER BY created_at DESC").all(id) as { id: string; status: string; reason: string | null; created_at: number }[];
  const details = Object.entries(JSON.parse(pay.details_json) as Record<string, string>);
  const money = (c: number) => formatCents(c, o.currency);
  const coinAmount = pay.type === "crypto" && pay.amount_base && pay.coin_decimals != null ? `${formatBaseUnits(pay.amount_base, pay.coin_decimals)} ${pay.coin}` : null;
  const address = pay.type === "crypto" ? (JSON.parse(pay.details_json) as Record<string, string>).address : undefined;
  const qr = address ? await QRCode.toString(address, { type: "svg", margin: 0, errorCorrectionLevel: "M" }) : null;
  const rejected = proofs.find((p) => p.status === "rejected" && p.reason && p.reason !== "Order cancelled");

  return (
    <>
      <h1>Order {o.number}</h1>
      <p>
        <span className={`pill ${o.status}`}>{o.status.replace("_", " ")}</span> <span className="muted">Placed {when(o.created_at)}</span>
      </p>

      {o.status === "PENDING_PAYMENT" && (
        <section className="card stack" aria-labelledby="h-pay">
          <h2 id="h-pay" style={{ margin: 0 }}>Pay {coinAmount ?? money(o.total_cents)}</h2>
          {rejected && <p className="msg err">Your last proof wasn't accepted: {rejected.reason}</p>}
          <p style={{ margin: 0 }}>{pay.instructions}</p>
          {coinAmount && (
            <p className="muted" style={{ margin: 0 }}>
              That is {money(o.total_cents)} at {money(pay.price_cents ?? 0)} per {pay.coin} (rate fixed {pay.price_at ? when(pay.price_at) : ""}). Send at least this amount; the fee for sending is yours.
            </p>
          )}
          <div className="row" style={{ alignItems: "flex-start" }}>
            {qr && <div className="qr" role="img" aria-label="QR code of the wallet address" dangerouslySetInnerHTML={{ __html: qr }} />}
            <table style={{ flex: 1, minWidth: 240 }}>
              <tbody>
                <tr><th scope="row">Method</th><td>{pay.label}</td></tr>
                {details.map(([k, v]) => (
                  <tr key={k}><th scope="row" style={{ textTransform: "capitalize" }}>{k}</th><td className="mono">{v}</td></tr>
                ))}
                {pay.type !== "crypto" && <tr><th scope="row">Reference</th><td className="mono">{o.number}</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="warn" style={{ margin: 0 }}>Pay by {when(o.pay_deadline_at)} or the order is cancelled.</p>
          <h2>Then upload your proof</h2>
          <ActionForm action={uploadProofAction.bind(null, o.id)} submit="Upload proof">
            <input type="hidden" name="t" value={token ?? ""} />
            <label>Screenshot, photo or PDF of the payment (JPEG, PNG, WebP or PDF, up to 5 MB)<input name="proof" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required /></label>
            <label>Transaction ID or note (optional)<input name="note" maxLength={500} /></label>
          </ActionForm>
        </section>
      )}

      {o.status === "PAYMENT_SUBMITTED" && <p className="card">We have your proof and will review it shortly. You'll get an email either way.</p>}
      {o.status === "CANCELLED" && <p className="card">This order was cancelled{o.cancel_reason ? `: ${o.cancel_reason}` : "."}{o.refund_note ? ` Refund: ${o.refund_note}` : ""}</p>}
      {o.status === "SHIPPED" && ship.carrier && (
        <p className="card">
          Shipped with {ship.carrier}. Tracking: <span className="mono">{ship.tracking_number}</span>{" "}
          {ship.tracking_url && <a href={ship.tracking_url} rel="noopener noreferrer">Track it</a>}
        </p>
      )}

      <section className="card">
        <table>
          <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.name}><td>{i.name}</td><td>{i.qty}</td><td>{money(i.unit_cents)}</td><td>{money(i.line_cents)}</td></tr>
            ))}
            <tr><td colSpan={3}>Shipping ({ship.rule_name})</td><td>{money(o.shipping_cents)}</td></tr>
            <tr><th colSpan={3}>Total</th><th>{money(o.total_cents)}</th></tr>
          </tbody>
        </table>
        <p className="muted">
          Ship to {ship.name}, {ship.line1}{ship.line2 ? `, ${ship.line2}` : ""}, {ship.city}{ship.region ? `, ${ship.region}` : ""} {ship.postal ?? ""} {ship.country}
        </p>
      </section>
      <p className="muted">Keep this link: it's how you come back to this order.</p>
    </>
  );
}
