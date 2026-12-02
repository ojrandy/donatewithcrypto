import type { Db } from "./db.ts";

export type ShippingRule = { id: string; name: string; fee_cents: number };

/**
 * First active rule (lowest priority number) that matches the warehouse, country, total weight
 * and item count. Returns null when nothing matches; the cart then cannot be ordered.
 */
export function matchShippingRule(
  db: Db,
  q: { warehouseId: string; country: string; weightG: number; itemCount: number },
): ShippingRule | null {
  const row = db
    .prepare(
      `SELECT id, name, fee_cents FROM shipping_rules
        WHERE active = 1 AND warehouse_id = ?
          AND (country IS NULL OR country = ?)
          AND min_weight_g <= ? AND (max_weight_g IS NULL OR max_weight_g >= ?)
          AND min_items <= ? AND (max_items IS NULL OR max_items >= ?)
        ORDER BY priority ASC, id ASC
        LIMIT 1`,
    )
    .get(q.warehouseId, q.country.toUpperCase(), q.weightG, q.weightG, q.itemCount, q.itemCount);
  return (row as ShippingRule | undefined) ?? null;
}
