import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb } from "./db.ts";
import type { Ctx } from "./context.ts";
import type { PlaceOrderInput } from "./checkout.ts";

export const T0 = Date.UTC(2026, 11, 1, 12, 0, 0);

/** A fresh in-memory store with one warehouse, two products, two shipping rules and two payment methods. */
export function makeCtx(opts: { stock?: boolean } = {}): Ctx & { clock: { t: number } } {
  const db = openDb(":memory:");
  const clock = { t: T0 };
  db.exec(`
    INSERT INTO warehouses (id, name, country, currency) VALUES ('us', 'US warehouse', 'US', 'USD');
    INSERT INTO products (id, sku, name, weight_g) VALUES ('mug', 'MUG-1', 'Mug', 400), ('tee', 'TEE-1', 'T-shirt', 200);
    INSERT INTO prices (product_id, warehouse_id, amount_cents) VALUES ('mug', 'us', 1250), ('tee', 'us', 2000);
    INSERT INTO stock_levels (product_id, warehouse_id, on_hand, low_stock_at) VALUES ('mug', 'us', 3, 1), ('tee', 'us', 10, 2);
    INSERT INTO shipping_rules (id, name, warehouse_id, country, max_weight_g, fee_cents, priority) VALUES
      ('us-light', 'US light', 'us', 'US', 1000, 500, 10),
      ('us-any',   'US any',   'us', 'US', NULL, 1500, 20);
    INSERT INTO payment_methods (id, type, label, enabled, details_json, coin, coin_decimals, coin_price_cents, coin_price_at) VALUES
      ('btc', 'crypto', 'Bitcoin', 1, '{"address":"bc1qexample"}', 'BTC', 8, 10000000, ${T0}),
      ('bank', 'bank', 'Bank transfer', 0, '{"iban":"XX00"}', NULL, NULL, NULL, NULL);
  `);
  if (opts.stock !== false) db.exec("INSERT INTO settings (key, value) VALUES ('stock_counting', '1')");
  return {
    db,
    clock,
    now: () => clock.t,
    config: {
      baseUrl: "https://shop.test",
      privateDir: mkdtempSync(join(tmpdir(), "store-private-")),
      storeInbox: "inbox@shop.test",
      tokenKeys: [{ version: 1, secret: "test-secret-test-secret-test-secret-1234" }],
      payWindowDays: 14,
      rejectGraceDays: 3,
    },
  };
}

export const cart = (over: Partial<PlaceOrderInput> = {}): PlaceOrderInput => ({
  warehouseId: "us",
  items: [{ productId: "mug", qty: 2 }],
  email: "Buyer@Example.com",
  shipping: { name: "Ada", line1: "1 Main St", city: "Austin", country: "us" },
  paymentMethodId: "btc",
  ...over,
});

export const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
