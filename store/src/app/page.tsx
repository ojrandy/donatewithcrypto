import { connection } from "next/server";
import { ActionForm } from "../components/action-form.tsx";
import { formatCents } from "../core/money.ts";
import { listPaymentMethods } from "../core/payment-methods.ts";
import { getCtx } from "../server/ctx.ts";
import { placeOrderAction } from "./actions.ts";

type Product = { id: string; name: string; amount_cents: number; on_hand: number | null };

export default async function Shop() {
  await connection();
  const ctx = getCtx();
  const wh = ctx.db.prepare("SELECT id, name, currency FROM warehouses ORDER BY id LIMIT 1").get() as { id: string; name: string; currency: string } | undefined;
  if (!wh) return <p>The store isn't set up yet. Run <code>node scripts/seed.ts</code>.</p>;
  const counting = (ctx.db.prepare("SELECT value FROM settings WHERE key = 'stock_counting'").get() as { value: string } | undefined)?.value === "1";
  const products = ctx.db
    .prepare(
      `SELECT p.id, p.name, pr.amount_cents, s.on_hand FROM products p
         JOIN prices pr ON pr.product_id = p.id AND pr.warehouse_id = ?
         LEFT JOIN stock_levels s ON s.product_id = p.id AND s.warehouse_id = ?
        WHERE p.active = 1 ORDER BY p.name`,
    )
    .all(wh.id, wh.id) as Product[];
  const methods = listPaymentMethods(ctx, { enabledOnly: true });

  return (
    <>
      <h1>Shop</h1>
      <p className="muted">Pay by bank transfer or crypto, then upload your proof. Shipping from {wh.name}.</p>
      <ActionForm action={placeOrderAction} submit="Place order">
        <input type="hidden" name="warehouse" value={wh.id} />
        <section className="card stack" aria-labelledby="h-items">
          <h2 id="h-items" style={{ margin: 0 }}>1. Products</h2>
          {products.map((p) => {
            const out = counting && (p.on_hand ?? 0) <= 0;
            return (
              <label key={p.id} className="row" style={{ justifyContent: "space-between" }}>
                <span>
                  {p.name} <span className="muted">· {formatCents(p.amount_cents, wh.currency)}</span>
                  {counting && !out && (p.on_hand ?? 0) <= 5 ? <span className="warn"> · only {p.on_hand} left</span> : null}
                  {out ? <span className="warn"> · out of stock</span> : null}
                </span>
                <input name={`qty_${p.id}`} type="number" min={0} max={counting ? (p.on_hand ?? 0) : 99} defaultValue={0} disabled={out} style={{ width: 80 }} aria-label={`Quantity of ${p.name}`} />
              </label>
            );
          })}
        </section>
        <section className="card stack" aria-labelledby="h-ship">
          <h2 id="h-ship" style={{ margin: 0 }}>2. Delivery</h2>
          <div className="grid2">
            <label>Full name<input name="name" required autoComplete="name" /></label>
            <label>Email<input name="email" type="email" required autoComplete="email" /></label>
          </div>
          <label>Address<input name="line1" required autoComplete="address-line1" /></label>
          <label>Apartment, suite (optional)<input name="line2" autoComplete="address-line2" /></label>
          <div className="grid2">
            <label>City<input name="city" required autoComplete="address-level2" /></label>
            <label>State / region<input name="region" autoComplete="address-level1" /></label>
            <label>Postal code<input name="postal" autoComplete="postal-code" /></label>
            <label>Country (2 letters, e.g. US)<input name="country" required maxLength={2} defaultValue="US" autoComplete="country" style={{ textTransform: "uppercase" }} /></label>
          </div>
        </section>
        <section className="card stack" aria-labelledby="h-pay">
          <h2 id="h-pay" style={{ margin: 0 }}>3. Payment method</h2>
          {methods.length === 0 && <p className="warn">No payment method is available right now.</p>}
          {methods.map((m, i) => (
            <label key={m.id} className="row" style={{ color: "var(--ink)" }}>
              <input type="radio" name="paymentMethod" value={m.id} required defaultChecked={i === 0} />
              <span>
                {m.label}
                {m.type === "crypto" && m.coin ? <span className="muted"> · amount quoted at checkout</span> : null}
              </span>
            </label>
          ))}
          <p className="muted" style={{ margin: 0 }}>You pay outside this site, then upload a screenshot or receipt on your order page. Shipping is added at the next step.</p>
        </section>
      </ActionForm>
    </>
  );
}
