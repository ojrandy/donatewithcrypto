import { z } from "zod";
import { tx } from "./db.ts";
import { type Ctx, OrderError } from "./context.ts";
import { queueMail } from "./outbox.ts";

/**
 * Products, per-warehouse prices and stock, edited by an admin.
 * Placed orders keep their own snapshot rows, so nothing here can change an order that exists.
 * Products are deactivated, never deleted: order history still names them.
 */

export type WarehouseCell = { warehouseId: string; priceCents: number | null; onHand: number | null; lowStockAt: number | null };
export type ProductRecord = { id: string; sku: string; name: string; weightG: number; active: boolean; cells: WarehouseCell[] };

const fail = (code: string, msg: string) => new OrderError(code, msg);

export function listProducts(ctx: Ctx, opts: { includeInactive?: boolean } = {}): ProductRecord[] {
  const warehouses = ctx.db.prepare("SELECT id FROM warehouses ORDER BY id").all() as { id: string }[];
  const products = ctx.db
    .prepare(`SELECT id, sku, name, weight_g, active FROM products ${opts.includeInactive ? "" : "WHERE active = 1"} ORDER BY active DESC, name`)
    .all() as { id: string; sku: string; name: string; weight_g: number; active: number }[];
  const price = ctx.db.prepare("SELECT amount_cents FROM prices WHERE product_id = ? AND warehouse_id = ?");
  const stock = ctx.db.prepare("SELECT on_hand, low_stock_at FROM stock_levels WHERE product_id = ? AND warehouse_id = ?");
  return products.map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    weightG: p.weight_g,
    active: p.active === 1,
    cells: warehouses.map((w) => {
      const pr = price.get(p.id, w.id) as { amount_cents: number } | undefined;
      const st = stock.get(p.id, w.id) as { on_hand: number; low_stock_at: number } | undefined;
      return { warehouseId: w.id, priceCents: pr?.amount_cents ?? null, onHand: st?.on_hand ?? null, lowStockAt: st?.low_stock_at ?? null };
    }),
  }));
}

export function getProduct(ctx: Ctx, id: string): ProductRecord | null {
  return listProducts(ctx, { includeInactive: true }).find((p) => p.id === id) ?? null;
}

const cell = z.object({
  warehouseId: z.string().min(1).max(64),
  priceCents: z.number().int().min(0).max(100_000_000).nullable(),
  onHand: z.number().int().min(0).max(1_000_000).nullable(),
  lowStockAt: z.number().int().min(0).max(1_000_000).nullable(),
  /** What the admin saw when the form opened. If stock moved since (an order was paid), the save is refused. */
  expectedOnHand: z.number().int().nullable().optional(),
});
const fields = {
  name: z.string().trim().min(1, "Give the product a name.").max(120),
  weightG: z.number().int("Weight is whole grams.").min(0).max(1_000_000),
  active: z.boolean(),
  cells: z.array(cell).max(50),
};
export const createProductInput = z.object({
  sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9-]{1,31}$/, "SKU: 2 to 32 letters, digits or dashes."),
  ...fields,
});
export const updateProductInput = z.object({ ...fields });
export type CreateProductInput = z.input<typeof createProductInput>;
export type UpdateProductInput = z.input<typeof updateProductInput>;

const slug = (sku: string) => sku.toLowerCase();

function applyCells(ctx: Ctx, productId: string, cells: z.output<typeof cell>[]): void {
  for (const c of cells) {
    if (!ctx.db.prepare("SELECT 1 FROM warehouses WHERE id = ?").get(c.warehouseId)) throw fail("bad_warehouse", `Unknown warehouse ${c.warehouseId}.`);
    if (c.priceCents == null) {
      ctx.db.prepare("DELETE FROM prices WHERE product_id = ? AND warehouse_id = ?").run(productId, c.warehouseId);
    } else {
      ctx.db
        .prepare("INSERT INTO prices (product_id, warehouse_id, amount_cents) VALUES (?, ?, ?) ON CONFLICT(product_id, warehouse_id) DO UPDATE SET amount_cents = excluded.amount_cents")
        .run(productId, c.warehouseId, c.priceCents);
    }
    if (c.onHand == null) continue; // blank = leave stock alone
    const cur = ctx.db.prepare("SELECT on_hand FROM stock_levels WHERE product_id = ? AND warehouse_id = ?").get(productId, c.warehouseId) as { on_hand: number } | undefined;
    if (cur && c.expectedOnHand != null && cur.on_hand !== c.expectedOnHand) {
      throw fail("stock_changed", `Stock for ${c.warehouseId} changed while you were editing (now ${cur.on_hand}). Reload the page and try again.`);
    }
    ctx.db
      .prepare(
        "INSERT INTO stock_levels (product_id, warehouse_id, on_hand, low_stock_at) VALUES (?, ?, ?, ?) ON CONFLICT(product_id, warehouse_id) DO UPDATE SET on_hand = excluded.on_hand, low_stock_at = excluded.low_stock_at",
      )
      .run(productId, c.warehouseId, c.onHand, c.lowStockAt ?? 0);
  }
}

function log(ctx: Ctx, productId: string, adminId: string, action: "create" | "update", before: ProductRecord | null, after: ProductRecord): void {
  ctx.db
    .prepare("INSERT INTO catalog_changes (product_id, admin_id, action, before, after, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(productId, adminId, action, before ? JSON.stringify(before) : null, JSON.stringify(after), ctx.now());
}

export function createProduct(ctx: Ctx, adminId: string, raw: CreateProductInput): ProductRecord {
  const input = createProductInput.parse(raw);
  return tx(ctx.db, () => {
    const id = slug(input.sku);
    if (ctx.db.prepare("SELECT 1 FROM products WHERE id = ? OR sku = ?").get(id, input.sku)) throw fail("sku_taken", `The SKU ${input.sku} is already used.`);
    ctx.db.prepare("INSERT INTO products (id, sku, name, weight_g, active) VALUES (?, ?, ?, ?, ?)").run(id, input.sku, input.name, input.weightG, input.active ? 1 : 0);
    applyCells(ctx, id, input.cells);
    const after = getProduct(ctx, id)!;
    log(ctx, id, adminId, "create", null, after);
    return after;
  });
}

export function updateProduct(ctx: Ctx, adminId: string, productId: string, raw: UpdateProductInput): ProductRecord {
  const input = updateProductInput.parse(raw);
  return tx(ctx.db, () => {
    const before = getProduct(ctx, productId);
    if (!before) throw fail("not_found", "Product not found.");
    ctx.db.prepare("UPDATE products SET name = ?, weight_g = ?, active = ? WHERE id = ?").run(input.name, input.weightG, input.active ? 1 : 0, productId);
    applyCells(ctx, productId, input.cells);
    const after = getProduct(ctx, productId)!;
    if (JSON.stringify(before) === JSON.stringify(after)) throw fail("nothing_to_change", "Nothing to change.");
    log(ctx, productId, adminId, "update", before, after);
    // Switching a product off while it still has stock is easy to do by accident, so the inbox hears about it.
    if (before.active && !after.active) queueMail(ctx.db, ctx.now(), ctx.config.storeInbox, `Product deactivated: ${after.name}`, `${after.name} (${after.sku}) was switched off by admin ${adminId}. It no longer appears in the shop. Placed orders are unaffected.`);
    return after;
  });
}

export function setStockCounting(ctx: Ctx, adminId: string, on: boolean): void {
  tx(ctx.db, () => {
    ctx.db.prepare("INSERT INTO settings (key, value) VALUES ('stock_counting', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(on ? "1" : "0");
    ctx.db
      .prepare("INSERT INTO catalog_changes (product_id, admin_id, action, before, after, created_at) VALUES ('*', ?, 'update', NULL, ?, ?)")
      .run(adminId, JSON.stringify({ stock_counting: on }), ctx.now());
  });
}

export function catalogChanges(ctx: Ctx, productId: string, limit = 10) {
  return ctx.db
    .prepare("SELECT id, admin_id, action, created_at FROM catalog_changes WHERE product_id = ? ORDER BY id DESC LIMIT ?")
    .all(productId, limit) as { id: number; admin_id: string; action: string; created_at: number }[];
}
