/**
 * The order core's tables. Money is integer cents; crypto amounts are the coin's base unit as TEXT
 * (they overflow 64-bit integers for 18-decimal coins). Times are unix milliseconds.
 * Snapshot tables (order_items, order_payment, order_shipping) are written once at checkout.
 */
export const SCHEMA = /* sql */ `
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS warehouses (
  id       TEXT PRIMARY KEY,
  name     TEXT NOT NULL,
  country  TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD'
);

CREATE TABLE IF NOT EXISTS products (
  id       TEXT PRIMARY KEY,
  sku      TEXT NOT NULL UNIQUE,
  name     TEXT NOT NULL,
  weight_g INTEGER NOT NULL CHECK (weight_g >= 0),
  active   INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS prices (
  product_id   TEXT NOT NULL REFERENCES products(id),
  warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  PRIMARY KEY (product_id, warehouse_id)
);

CREATE TABLE IF NOT EXISTS stock_levels (
  product_id   TEXT NOT NULL REFERENCES products(id),
  warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
  on_hand      INTEGER NOT NULL,
  low_stock_at INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, warehouse_id)
);

CREATE TABLE IF NOT EXISTS shipping_rules (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  warehouse_id TEXT NOT NULL REFERENCES warehouses(id),
  country      TEXT,                 -- NULL = any country
  min_weight_g INTEGER NOT NULL DEFAULT 0,
  max_weight_g INTEGER,              -- NULL = no upper bound (inclusive bound otherwise)
  min_items    INTEGER NOT NULL DEFAULT 1,
  max_items    INTEGER,              -- NULL = no upper bound
  fee_cents    INTEGER NOT NULL CHECK (fee_cents >= 0),
  priority     INTEGER NOT NULL,     -- lower runs first; the first match wins
  active       INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS payment_methods (
  id               TEXT PRIMARY KEY,
  type             TEXT NOT NULL CHECK (type IN ('crypto','bank','p2p','other')),
  label            TEXT NOT NULL,
  enabled          INTEGER NOT NULL DEFAULT 0,
  instructions     TEXT NOT NULL DEFAULT '',
  details_json     TEXT NOT NULL DEFAULT '{}',  -- wallet / IBAN / handle, shown to the customer
  coin             TEXT,                        -- crypto only, e.g. BTC
  coin_decimals    INTEGER,                     -- crypto only, e.g. 8
  coin_price_cents INTEGER,                     -- crypto only: admin-set price of 1 coin
  coin_price_at    INTEGER
);

CREATE TABLE IF NOT EXISTS payment_method_changes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  method_id  TEXT NOT NULL,
  admin_id   TEXT NOT NULL,
  before     TEXT NOT NULL,
  after      TEXT NOT NULL,
  ip         TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id              TEXT PRIMARY KEY,
  number          TEXT NOT NULL UNIQUE,
  status          TEXT NOT NULL CHECK (status IN
                    ('PENDING_PAYMENT','PAYMENT_SUBMITTED','PAID','PROCESSING','SHIPPED','DELIVERED','CANCELLED')),
  warehouse_id    TEXT NOT NULL REFERENCES warehouses(id),
  currency        TEXT NOT NULL,
  subtotal_cents  INTEGER NOT NULL,
  shipping_cents  INTEGER NOT NULL,
  total_cents     INTEGER NOT NULL,
  email           TEXT NOT NULL,
  customer_id     TEXT,
  affiliate_id    TEXT,
  pay_deadline_at INTEGER NOT NULL,
  token_version   INTEGER NOT NULL DEFAULT 1,
  stock_short     INTEGER NOT NULL DEFAULT 0,
  backorder       INTEGER NOT NULL DEFAULT 0,
  cancel_reason   TEXT,
  refund_note     TEXT,
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS orders_status ON orders(status, pay_deadline_at);
CREATE INDEX IF NOT EXISTS orders_email ON orders(email);

CREATE TABLE IF NOT EXISTS order_items (
  order_id    TEXT NOT NULL REFERENCES orders(id),
  line        INTEGER NOT NULL,
  product_id  TEXT NOT NULL,
  sku         TEXT NOT NULL,
  name        TEXT NOT NULL,
  weight_g    INTEGER NOT NULL,
  unit_cents  INTEGER NOT NULL,
  qty         INTEGER NOT NULL CHECK (qty > 0),
  line_cents  INTEGER NOT NULL,
  stock_taken INTEGER NOT NULL DEFAULT 0,   -- 1 once this line was decremented at PAID
  PRIMARY KEY (order_id, line)
);

CREATE TABLE IF NOT EXISTS order_payment (
  order_id     TEXT PRIMARY KEY REFERENCES orders(id),
  method_id    TEXT NOT NULL,
  type         TEXT NOT NULL,
  label        TEXT NOT NULL,
  instructions TEXT NOT NULL,
  details_json TEXT NOT NULL,
  coin         TEXT,
  amount_base  TEXT,     -- crypto amount in the coin's smallest unit
  coin_decimals INTEGER,
  price_cents  INTEGER,  -- rate used: price of 1 coin
  price_at     INTEGER
);

CREATE TABLE IF NOT EXISTS order_shipping (
  order_id        TEXT PRIMARY KEY REFERENCES orders(id),
  name            TEXT NOT NULL,
  line1           TEXT NOT NULL,
  line2           TEXT,
  city            TEXT NOT NULL,
  region          TEXT,
  postal          TEXT,
  country         TEXT NOT NULL,
  rule_id         TEXT NOT NULL,
  rule_name       TEXT NOT NULL,
  fee_cents       INTEGER NOT NULL,
  carrier         TEXT,
  tracking_number TEXT,
  tracking_url    TEXT
);

CREATE TABLE IF NOT EXISTS payment_proofs (
  id          TEXT PRIMARY KEY,
  order_id    TEXT NOT NULL REFERENCES orders(id),
  path        TEXT NOT NULL,   -- relative to the private directory
  mime        TEXT NOT NULL,
  size        INTEGER NOT NULL,
  sha256      TEXT NOT NULL,
  note        TEXT,
  status      TEXT NOT NULL CHECK (status IN ('pending','accepted','rejected')),
  reviewer_id TEXT,
  reason      TEXT,
  created_at  INTEGER NOT NULL,
  reviewed_at INTEGER
);
CREATE INDEX IF NOT EXISTS proofs_order ON payment_proofs(order_id);
CREATE INDEX IF NOT EXISTS proofs_sha ON payment_proofs(sha256);

CREATE TABLE IF NOT EXISTS order_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id    TEXT NOT NULL REFERENCES orders(id),
  kind        TEXT NOT NULL,   -- 'transition' | 'reminder_d3' | 'reminder_d12' | 'note'
  from_status TEXT,
  to_status   TEXT,
  actor       TEXT NOT NULL,   -- 'customer' | 'system' | 'admin:<id>'
  reason      TEXT,
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS events_order ON order_events(order_id, kind);

-- Transactional outbox: written in the same transaction as the change, sent after commit.
CREATE TABLE IF NOT EXISTS mail_outbox (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  to_addr    TEXT NOT NULL,
  subject    TEXT NOT NULL,
  body       TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  sent_at    INTEGER,
  attempts   INTEGER NOT NULL DEFAULT 0,
  last_error TEXT
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key          TEXT PRIMARY KEY,
  count        INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);
-- Audit trail for catalogue edits (products, prices, stock). Order snapshots never read it.
CREATE TABLE IF NOT EXISTS catalog_changes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id TEXT NOT NULL,
  admin_id   TEXT NOT NULL,
  action     TEXT NOT NULL,   -- 'create' | 'update'
  before     TEXT,
  after      TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS catalog_product ON catalog_changes(product_id, id);
`;
