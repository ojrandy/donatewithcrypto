import type { Metadata } from "next";
import { connection } from "next/server";
import { ActionForm } from "../../../components/action-form.tsx";
import { formatCents } from "../../../core/money.ts";
import { listPaymentMethods, methodChanges } from "../../../core/payment-methods.ts";
import { requireAdmin } from "../../../server/admin-auth.ts";
import { getCtx } from "../../../server/ctx.ts";
import { setPriceAction, updateMethodAction } from "../actions.ts";

export const metadata: Metadata = { title: "Payment methods" };

const stamp = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace("T", " ") + " UTC";

export default async function Payments() {
  await connection();
  await requireAdmin();
  const ctx = getCtx();
  const methods = listPaymentMethods(ctx);
  const currency = (ctx.db.prepare("SELECT currency FROM warehouses ORDER BY id LIMIT 1").get() as { currency: string } | undefined)?.currency ?? "USD";

  return (
    <>
      <h1>Payment methods</h1>
      <p className="muted">
        Changing details needs your password again, is logged, and emails the store inbox. Orders already placed keep the details they were created with.
      </p>
      {methods.map((m) => {
        const rows = Object.entries(m.details);
        const history = methodChanges(ctx, m.id, 5);
        return (
          <section key={m.id} className="card stack">
            <h2 style={{ margin: 0 }}>
              {m.label} <span className="pill">{m.type}</span> <span className={`pill ${m.enabled ? "PAID" : "CANCELLED"}`}>{m.enabled ? "enabled" : "disabled"}</span>
            </h2>

            {m.type === "crypto" && (
              <ActionForm action={setPriceAction.bind(null, m.id)} submit="Update price" className="row">
                <label>
                  Price of 1 {m.coin} in {currency} (now {m.coinPriceCents ? formatCents(m.coinPriceCents, currency) : "not set"}
                  {m.coinPriceAt ? `, set ${stamp(m.coinPriceAt)}` : ""})
                  <input name="price" type="number" step="0.01" min="0.01" required />
                </label>
              </ActionForm>
            )}

            <details>
              <summary>Edit details</summary>
              <ActionForm action={updateMethodAction.bind(null, m.id)} submit="Save changes">
                <label>Label<input name="label" defaultValue={m.label} required maxLength={80} /></label>
                <label>Instructions shown to the customer<textarea name="instructions" defaultValue={m.instructions} rows={3} maxLength={2000} /></label>
                {m.type === "crypto" && (
                  <div className="grid2">
                    <label>Coin symbol<input name="coin" defaultValue={m.coin ?? ""} required maxLength={10} /></label>
                    <label>Decimals<input name="decimals" type="number" min={0} max={36} defaultValue={m.coinDecimals ?? 8} required /></label>
                  </div>
                )}
                {Array.from({ length: Math.min(10, Math.max(rows.length + 1, 3)) }, (_, i) => (
                  <div key={i} className="grid2">
                    <label>Detail name {i + 1}<input name={`dk${i}`} defaultValue={rows[i]?.[0] ?? ""} maxLength={40} placeholder={i === 0 && m.type === "crypto" ? "address" : ""} /></label>
                    <label>Value<input name={`dv${i}`} defaultValue={rows[i]?.[1] ?? ""} maxLength={200} /></label>
                  </div>
                ))}
                <label className="row" style={{ color: "var(--ink)" }}><input type="checkbox" name="enabled" defaultChecked={m.enabled} /> Offer this method at checkout</label>
                <label>Your password (required)<input name="password" type="password" required autoComplete="current-password" /></label>
              </ActionForm>
            </details>

            {history.length > 0 && (
              <details>
                <summary>Recent changes</summary>
                <table>
                  <tbody>
                    {history.map((h) => (
                      <tr key={h.id}><td className="muted">{stamp(h.created_at)}</td><td>{h.admin_id}</td><td className="muted">{h.ip}</td></tr>
                    ))}
                  </tbody>
                </table>
              </details>
            )}
          </section>
        );
      })}
    </>
  );
}
