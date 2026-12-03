// node scripts/seed.ts   -> demo catalogue, shipping rules and TEST payment methods. Idempotent.
// The wallet and bank values below are placeholders. Replace them in /admin/payments/ before taking real orders.
import { join } from "node:path";
import { openDb } from "../src/core/db.ts";

const db = openDb(process.env.STORE_DB_PATH ?? join(process.cwd(), ".data", "store.sqlite"));
const now = Date.now();

db.exec(`
  INSERT OR IGNORE INTO warehouses (id, name, country, currency) VALUES ('us', 'US warehouse', 'US', 'USD');
  INSERT OR IGNORE INTO products (id, sku, name, weight_g) VALUES
    ('mug',  'MUG-1',  'Ceramic mug',      400),
    ('tee',  'TEE-1',  'Cotton T-shirt',   200),
    ('tote', 'TOTE-1', 'Canvas tote bag',  300);
  INSERT OR IGNORE INTO prices (product_id, warehouse_id, amount_cents) VALUES
    ('mug', 'us', 1250), ('tee', 'us', 2000), ('tote', 'us', 1800);
  INSERT OR IGNORE INTO stock_levels (product_id, warehouse_id, on_hand, low_stock_at) VALUES
    ('mug', 'us', 25, 5), ('tee', 'us', 40, 8), ('tote', 'us', 3, 2);
  INSERT OR IGNORE INTO shipping_rules (id, name, warehouse_id, country, max_weight_g, fee_cents, priority) VALUES
    ('us-light', 'US standard (up to 1 kg)', 'us', 'US', 1000, 500, 10),
    ('us-heavy', 'US standard (over 1 kg)',  'us', 'US', NULL, 1200, 20),
    ('intl',     'International',            'us', NULL, NULL, 2500, 90);
  INSERT OR IGNORE INTO settings (key, value) VALUES ('stock_counting', '1');
`);

db.prepare(
  `INSERT OR IGNORE INTO payment_methods
     (id, type, label, enabled, instructions, details_json, coin, coin_decimals, coin_price_cents, coin_price_at)
   VALUES ('btc', 'crypto', 'Bitcoin (TEST address)', 1, 'Send the exact amount shown, then upload a screenshot of the transaction.',
           '{"address":"bc1qtestonlytestonlytestonlytestonlyxxxxxx"}', 'BTC', 8, 9000000, ?)`,
).run(now);
db.prepare(
  `INSERT OR IGNORE INTO payment_methods (id, type, label, enabled, instructions, details_json)
   VALUES ('bank', 'bank', 'Bank transfer (TEST details)', 1, 'Use the order number as the payment reference.',
           '{"account name":"Example Store Ltd","iban":"XX00 0000 0000 0000"}')`,
).run();

console.log("Seeded: 1 warehouse, 3 products, 3 shipping rules, 2 TEST payment methods.");
