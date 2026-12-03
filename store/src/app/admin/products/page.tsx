import type { Metadata } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { ActionForm } from "../../../components/action-form.tsx";
import { catalogChanges, listProducts, type ProductRecord } from "../../../core/catalog.ts";
import { stockCountingOn } from "../../../core/orders.ts";
import { requireAdmin } from "../../../server/admin-auth.ts";
import { getCtx } from "../../../server/ctx.ts";
import { createProductAction, stockCountingAction, updateProductAction } from "../actions.ts";

export const metadata: Metadata = { title: "Products" };

const stamp = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace("T", " ") + " UTC";

type Wh = { id: string; name: string; currency: string };

/** One price + stock block per warehouse, shared by the add and edit forms. */
function WarehouseFields({ warehouses, product, counting }: { warehouses: Wh[]; product?: ProductRecord; counting: boolean }): ReactNode {
  return warehouses.map((w) => {
    const c = product?.cells.find((x) => x.warehouseId === w.id);
    return (
      <fieldset key={w.id} className="card stack" style={{ margin: 0 }}>
        <legend>{w.name}</legend>
        <div className="grid2">
          <label>
            Price ({w.currency}), blank = not sold here
            <input name={`price_${w.id}`} type="number" step="0.01" min="0" defaultValue={c?.priceCents != null ? (c.priceCents / 100).toFixed(2) : ""} />
          </label>
          {counting && (
            <>
              <label>
                In stock{product ? " (now)" : ""}
                <input name={`stock_${w.id}`} type="number" step="1" min="0" defaultValue={c?.onHand ?? ""} />
              </label>
              <label>
                Low-stock alert at
                <input name={`low_${w.id}`} type="number" step="1" min="0" defaultValue={c?.lowStockAt ?? 0} />
              </label>
            </>
          )}
        </div>
        {counting && c?.onHand != null && <input type="hidden" name={`expected_${w.id}`} value={c.onHand} />}
      </fieldset>
    );
  });
}

export default async function Products() {
  await connection();
  await requireAdmin();
  const ctx = getCtx();
  const warehouses = ctx.db.prepare("SELECT id, name, currency FROM warehouses ORDER BY id").all() as Wh[];
  const counting = stockCountingOn(ctx);
  const products = listProducts(ctx, { includeInactive: true });

  return (
    <>
      <h1>Products</h1>

      <section className="card">
        <ActionForm action={stockCountingAction} submit="Save" className="row">
          <label className="row" style={{ color: "var(--ink)" }}>
            <input type="checkbox" name="on" defaultChecked={counting} /> Count stock (refuse orders above what is in stock; take stock when an order is paid)
          </label>
        </ActionForm>
      </section>

      <details className="card">
        <summary><strong>Add a product</strong></summary>
        <ActionForm action={createProductAction} submit="Add product">
          <div className="grid2">
            <label>Name<input name="name" required maxLength={120} /></label>
            <label>SKU (cannot be changed later)<input name="sku" required maxLength={32} placeholder="MUG-2" style={{ textTransform: "uppercase" }} /></label>
            <label>Weight (grams, used for shipping rules)<input name="weight" type="number" min="0" step="1" required defaultValue={300} /></label>
          </div>
          <WarehouseFields warehouses={warehouses} counting={counting} />
          <label className="row" style={{ color: "var(--ink)" }}><input type="checkbox" name="active" defaultChecked /> Show in the shop</label>
        </ActionForm>
      </details>

      {products.map((p) => {
        const history = catalogChanges(ctx, p.id, 5);
        const total = p.cells.reduce((n, c) => n + (c.onHand ?? 0), 0);
        const low = counting && p.cells.some((c) => c.onHand != null && c.onHand <= (c.lowStockAt ?? 0));
        return (
          <section key={p.id} className="card stack">
            <h2 style={{ margin: 0 }}>
              {p.name} <span className="pill">{p.sku}</span> <span className={`pill ${p.active ? "PAID" : "CANCELLED"}`}>{p.active ? "in shop" : "hidden"}</span>
              {counting && <span className={low ? "warn" : "muted"}> · {total} in stock{low ? " (low)" : ""}</span>}
            </h2>
            <details>
              <summary>Edit</summary>
              <ActionForm action={updateProductAction.bind(null, p.id)} submit="Save changes">
                <div className="grid2">
                  <label>Name<input name="name" defaultValue={p.name} required maxLength={120} /></label>
                  <label>Weight (grams)<input name="weight" type="number" min="0" step="1" defaultValue={p.weightG} required /></label>
                </div>
                <WarehouseFields warehouses={warehouses} product={p} counting={counting} />
                <label className="row" style={{ color: "var(--ink)" }}><input type="checkbox" name="active" defaultChecked={p.active} /> Show in the shop</label>
                <p className="muted" style={{ margin: 0 }}>Orders already placed keep the price and name they were placed with.</p>
              </ActionForm>
            </details>
            {history.length > 0 && (
              <details>
                <summary>Recent changes</summary>
                <table>
                  <tbody>
                    {history.map((h) => (
                      <tr key={h.id}><td className="muted">{stamp(h.created_at)}</td><td>{h.admin_id}</td><td>{h.action}</td></tr>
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
