import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { tx } from "./db.ts";
import { type Ctx, DAY_MS, OrderError } from "./context.ts";
import { mulCents, toCoinBaseUnits } from "./money.ts";
import { matchShippingRule } from "./shipping.ts";
import { emitOrderEvents } from "./events.ts";
import { queueMail } from "./outbox.ts";
import { orderLink, stockCountingOn, writeEvent } from "./orders.ts";

const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) =>
  z.string().trim().max(max).nullish().transform((v) => v || null);

/** The only thing the client sends: ids, quantities, contact and address. No prices, no totals. */
export const placeOrderInput = z.object({
  warehouseId: text(64),
  items: z
    .array(z.object({ productId: text(64), qty: z.number().int().min(1).max(999) }))
    .min(1)
    .max(100),
  email: z.string().trim().toLowerCase().pipe(z.email().max(200)),
  shipping: z.object({
    name: text(120),
    line1: text(200),
    line2: optionalText(200),
    city: text(120),
    region: optionalText(120),
    postal: optionalText(32),
    country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "Use a two-letter country code."),
  }),
  paymentMethodId: text(64),
  customerId: z.string().max(64).nullish(),
  affiliateId: z.string().max(64).nullish(),
});
export type PlaceOrderInput = z.input<typeof placeOrderInput>;

type PricedLine = { productId: string; sku: string; name: string; weightG: number; unitCents: number; qty: number; lineCents: number };

type MethodRow = {
  id: string;
  type: string;
  label: string;
  enabled: number;
  instructions: string;
  details_json: string;
  coin: string | null;
  coin_decimals: number | null;
  coin_price_cents: number | null;
  coin_price_at: number | null;
};

function orderNumber(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return "S-" + Array.from(randomBytes(8), (b) => alphabet[b % alphabet.length]).join("");
}

export type PlacedOrder = { orderId: string; number: string; totalCents: number; link: string };

export function placeOrder(ctx: Ctx, raw: PlaceOrderInput): PlacedOrder {
  const input = placeOrderInput.parse(raw);

  // Same product twice -> one line.
  const qtyById = new Map<string, number>();
  for (const it of input.items) qtyById.set(it.productId, (qtyById.get(it.productId) ?? 0) + it.qty);

  const placed = tx(ctx.db, () => {
    const wh = ctx.db.prepare("SELECT id, currency FROM warehouses WHERE id = ?").get(input.warehouseId) as { id: string; currency: string } | undefined;
    if (!wh) throw new OrderError("bad_warehouse", "That warehouse doesn't exist.");

    // 1. Price every line on the server, for this warehouse.
    const lines: PricedLine[] = [];
    for (const [productId, qty] of qtyById) {
      const p = ctx.db
        .prepare(
          `SELECT p.id, p.sku, p.name, p.weight_g, pr.amount_cents
             FROM products p JOIN prices pr ON pr.product_id = p.id AND pr.warehouse_id = ?
            WHERE p.id = ? AND p.active = 1`,
        )
        .get(wh.id, productId) as { id: string; sku: string; name: string; weight_g: number; amount_cents: number } | undefined;
      if (!p) throw new OrderError("item_unavailable", "An item in your cart is no longer available from this warehouse.");
      lines.push({ productId: p.id, sku: p.sku, name: p.name, weightG: p.weight_g, unitCents: p.amount_cents, qty, lineCents: mulCents(p.amount_cents, qty) });
    }

    // 2. Stock check (nothing is held: unpaid orders don't reserve stock).
    if (stockCountingOn(ctx)) {
      for (const l of lines) {
        const s = ctx.db.prepare("SELECT on_hand FROM stock_levels WHERE product_id = ? AND warehouse_id = ?").get(l.productId, wh.id) as
          | { on_hand: number }
          | undefined;
        if (!s || s.on_hand < l.qty) throw new OrderError("out_of_stock", `Not enough stock for ${l.name}.`);
      }
    }

    // 3. Shipping: first matching rule, or no order.
    const subtotal = lines.reduce((a, l) => a + l.lineCents, 0);
    const weight = lines.reduce((a, l) => a + l.weightG * l.qty, 0);
    const count = lines.reduce((a, l) => a + l.qty, 0);
    const rule = matchShippingRule(ctx.db, { warehouseId: wh.id, country: input.shipping.country, weightG: weight, itemCount: count });
    if (!rule) throw new OrderError("no_shipping", "We can't ship this cart to that country. Try fewer items or another address.");
    const total = subtotal + rule.fee_cents;
    if (!Number.isSafeInteger(total)) throw new Error("order total overflow");

    // 4. Payment method, and the crypto amount at today's admin-set rate.
    const m = ctx.db.prepare("SELECT * FROM payment_methods WHERE id = ?").get(input.paymentMethodId) as MethodRow | undefined;
    if (!m || !m.enabled) throw new OrderError("payment_unavailable", "That payment method isn't available.");
    let amountBase: string | null = null;
    if (m.type === "crypto") {
      if (!m.coin || m.coin_decimals == null || !m.coin_price_cents) throw new OrderError("payment_unavailable", "That payment method isn't available.");
      amountBase = toCoinBaseUnits(total, m.coin_price_cents, m.coin_decimals).toString();
    }

    // 5. Write the order and its frozen snapshots.
    const now = ctx.now();
    const id = randomUUID();
    const number = orderNumber();
    ctx.db
      .prepare(
        `INSERT INTO orders (id, number, status, warehouse_id, currency, subtotal_cents, shipping_cents, total_cents, email,
                             customer_id, affiliate_id, pay_deadline_at, created_at, updated_at)
         VALUES (?, ?, 'PENDING_PAYMENT', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, number, wh.id, wh.currency, subtotal, rule.fee_cents, total, input.email, input.customerId ?? null, input.affiliateId ?? null,
        now + ctx.config.payWindowDays * DAY_MS, now, now);
    const insLine = ctx.db.prepare(
      `INSERT INTO order_items (order_id, line, product_id, sku, name, weight_g, unit_cents, qty, line_cents) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    lines.forEach((l, i) => insLine.run(id, i + 1, l.productId, l.sku, l.name, l.weightG, l.unitCents, l.qty, l.lineCents));
    ctx.db
      .prepare(
        `INSERT INTO order_payment (order_id, method_id, type, label, instructions, details_json, coin, amount_base, coin_decimals, price_cents, price_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, m.id, m.type, m.label, m.instructions, m.details_json, m.coin, amountBase, m.coin_decimals, m.coin_price_cents, m.coin_price_at);
    const s = input.shipping;
    ctx.db
      .prepare(
        `INSERT INTO order_shipping (order_id, name, line1, line2, city, region, postal, country, rule_id, rule_name, fee_cents)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, s.name, s.line1, s.line2, s.city, s.region, s.postal, s.country, rule.id, rule.name, rule.fee_cents);
    writeEvent(ctx, id, "transition", { kind: "customer" }, { from: null, to: "PENDING_PAYMENT" });

    const link = orderLink(ctx, { id, token_version: 1 });
    queueMail(
      ctx.db,
      now,
      input.email,
      `Order ${number}: payment instructions`,
      `Thanks for your order ${number}.\n\nPay with ${m.label} and upload your proof of payment within ${ctx.config.payWindowDays} days:\n${link}`,
    );
    return { orderId: id, number, totalCents: total, link };
  });

  emitOrderEvents([{ type: "order.placed", orderId: placed.orderId, at: ctx.now() }]);
  return placed;
}
