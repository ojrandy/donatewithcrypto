import { test } from "node:test";
import assert from "node:assert/strict";
import { DAY_MS, OrderError } from "./context.ts";
import { placeOrder } from "./checkout.ts";
import { acceptPayment, cancelOrder, getOrder, markDelivered, markShipped, move, rejectPayment, startProcessing } from "./orders.ts";
import { submitProof, sniffProof, readProof } from "./proofs.ts";
import { runOrderJobs } from "./jobs.ts";
import { signOrderToken, verifyOrderToken } from "./order-token.ts";
import { formatBaseUnits, toCoinBaseUnits } from "./money.ts";
import { onOrderEvent, type OrderEvent } from "./events.ts";
import { tx } from "./db.ts";
import { PNG, cart, makeCtx } from "./test-helpers.ts";

const code = (c: string) => (e: unknown) => e instanceof OrderError && e.code === c;
const stock = (ctx: ReturnType<typeof makeCtx>, id: string) =>
  (ctx.db.prepare("SELECT on_hand FROM stock_levels WHERE product_id = ?").get(id) as { on_hand: number }).on_hand;
const mails = (ctx: ReturnType<typeof makeCtx>) => ctx.db.prepare("SELECT to_addr, subject FROM mail_outbox ORDER BY id").all() as { to_addr: string; subject: string }[];

test("checkout prices on the server, picks the first matching shipping rule and snapshots payment", () => {
  const ctx = makeCtx();
  const placed = placeOrder(ctx, cart({ items: [{ productId: "mug", qty: 1 }, { productId: "mug", qty: 1 }] }));
  const o = getOrder(ctx, placed.orderId)!;
  assert.equal(o.status, "PENDING_PAYMENT");
  assert.equal(o.subtotal_cents, 2500); // 2 x 1250, duplicate lines merged
  assert.equal(o.shipping_cents, 500); // 800 g -> "US light" (priority 10)
  assert.equal(o.total_cents, 3000);
  assert.equal(o.email, "buyer@example.com");
  assert.equal(o.pay_deadline_at, ctx.clock.t + 14 * DAY_MS);
  const pay = ctx.db.prepare("SELECT amount_base, price_cents FROM order_payment WHERE order_id = ?").get(o.id) as { amount_base: string; price_cents: number };
  assert.equal(pay.amount_base, "30000"); // $30 at $100,000/BTC = 0.0003 BTC
  // Later price edits never touch the placed order.
  ctx.db.exec("UPDATE prices SET amount_cents = 1 WHERE product_id = 'mug'; UPDATE payment_methods SET details_json = '{\"address\":\"changed\"}'");
  const item = ctx.db.prepare("SELECT unit_cents FROM order_items WHERE order_id = ?").get(o.id) as { unit_cents: number };
  assert.equal(item.unit_cents, 1250);
  const snap = ctx.db.prepare("SELECT details_json FROM order_payment WHERE order_id = ?").get(o.id) as { details_json: string };
  assert.match(snap.details_json, /bc1qexample/);
  assert.equal(stock(ctx, "mug"), 3, "an unpaid order holds no stock");
  assert.deepEqual(mails(ctx).map((m) => m.to_addr), ["buyer@example.com"]);
});

test("heavier carts fall through to the next rule; no rule, disabled method, foreign warehouse all refuse", () => {
  const ctx = makeCtx({ stock: false });
  const heavy = placeOrder(ctx, cart({ items: [{ productId: "mug", qty: 3 }] })); // 1200 g
  assert.equal(getOrder(ctx, heavy.orderId)!.shipping_cents, 1500);
  assert.throws(() => placeOrder(ctx, cart({ shipping: { name: "A", line1: "x", city: "y", country: "FR" } })), code("no_shipping"));
  assert.throws(() => placeOrder(ctx, cart({ paymentMethodId: "bank" })), code("payment_unavailable"));
  assert.throws(() => placeOrder(ctx, cart({ items: [{ productId: "nope", qty: 1 }] })), code("item_unavailable"));
  assert.throws(() => placeOrder(ctx, cart({ items: [{ productId: "mug", qty: 0 }] })));
});

test("checkout refuses more than on_hand when stock counting is on", () => {
  const ctx = makeCtx();
  assert.throws(() => placeOrder(ctx, cart({ items: [{ productId: "mug", qty: 4 }] })), code("out_of_stock"));
});

test("happy path: proof -> paid (stock taken) -> processing -> shipped -> delivered, events emitted after commit", async () => {
  const ctx = makeCtx();
  const seen: OrderEvent["type"][] = [];
  const off = onOrderEvent((e) => void seen.push(e.type));
  const { orderId } = placeOrder(ctx, cart());
  const { proofId } = submitProof(ctx, { orderId, bytes: PNG, note: "txid abc" });
  assert.equal(getOrder(ctx, orderId)!.status, "PAYMENT_SUBMITTED");
  assert.equal(readProof(ctx, proofId)!.mime, "image/png");

  assert.deepEqual(acceptPayment(ctx, orderId, "admin1"), { backorder: false });
  assert.equal(stock(ctx, "mug"), 1);
  assert.ok(mails(ctx).some((m) => m.subject.startsWith("Low stock")), "crossing low_stock_at emails the inbox");

  startProcessing(ctx, orderId, "admin1");
  assert.throws(() => markShipped(ctx, orderId, "admin1", { carrier: "UPS", trackingNumber: "" }), code("tracking_required"));
  markShipped(ctx, orderId, "admin1", { carrier: "UPS", trackingNumber: "1Z999", trackingUrl: "https://ups.test/1Z999" });
  markDelivered(ctx, orderId, "admin1");
  assert.equal(getOrder(ctx, orderId)!.status, "DELIVERED");

  await new Promise((r) => setImmediate(r));
  off();
  assert.deepEqual(seen, ["order.placed", "order.paid", "order.delivered"]);
  const trail = ctx.db.prepare("SELECT to_status FROM order_events WHERE order_id = ? AND kind = 'transition' ORDER BY id").all(orderId) as { to_status: string }[];
  assert.deepEqual(trail.map((r) => r.to_status), ["PENDING_PAYMENT", "PAYMENT_SUBMITTED", "PAID", "PROCESSING", "SHIPPED", "DELIVERED"]);
});

test("no skipping states, and no actor can make a move it doesn't own", () => {
  const ctx = makeCtx();
  const { orderId } = placeOrder(ctx, cart());
  assert.throws(() => acceptPayment(ctx, orderId, "admin1"), code("bad_transition"));
  assert.throws(() => startProcessing(ctx, orderId, "admin1"), code("bad_transition"));
  assert.throws(() => tx(ctx.db, () => move(ctx, getOrder(ctx, orderId)!, "PAID", { kind: "customer" })), code("bad_transition"));
  assert.equal(getOrder(ctx, orderId)!.status, "PENDING_PAYMENT");
});

test("a stale read loses: the second of two concurrent accepts fails and stock moves once", () => {
  const ctx = makeCtx();
  const { orderId } = placeOrder(ctx, cart());
  submitProof(ctx, { orderId, bytes: PNG });
  const stale = getOrder(ctx, orderId)!; // what a second admin's page loaded
  acceptPayment(ctx, orderId, "admin1");
  assert.throws(() => tx(ctx.db, () => move(ctx, stale, "PAID", { kind: "admin", id: "admin2" })), code("conflict"));
  assert.throws(() => acceptPayment(ctx, orderId, "admin2"), code("bad_transition"));
  assert.equal(stock(ctx, "mug"), 1);
});

test("rejecting a proof sends the order back and gives at least 3 more days", () => {
  const ctx = makeCtx();
  const { orderId } = placeOrder(ctx, cart());
  ctx.clock.t += 13 * DAY_MS;
  submitProof(ctx, { orderId, bytes: PNG });
  assert.throws(() => rejectPayment(ctx, orderId, "admin1", " "), code("reason_required"));
  rejectPayment(ctx, orderId, "admin1", "Amount doesn't match");
  const o = getOrder(ctx, orderId)!;
  assert.equal(o.status, "PENDING_PAYMENT");
  assert.equal(o.pay_deadline_at, ctx.clock.t + 3 * DAY_MS);
  const proof = ctx.db.prepare("SELECT status, reason FROM payment_proofs WHERE order_id = ?").get(orderId) as { status: string; reason: string };
  assert.deepEqual({ ...proof }, { status: "rejected", reason: "Amount doesn't match" });
  submitProof(ctx, { orderId, bytes: PNG }); // can re-upload
});

test("stock running out before PAID makes a backorder, not a failure", () => {
  const ctx = makeCtx();
  const a = placeOrder(ctx, cart({ items: [{ productId: "mug", qty: 3 }] }));
  const b = placeOrder(ctx, cart({ items: [{ productId: "mug", qty: 1 }] }));
  submitProof(ctx, { orderId: a.orderId, bytes: PNG });
  submitProof(ctx, { orderId: b.orderId, bytes: new Uint8Array([...PNG, 9]) });
  acceptPayment(ctx, a.orderId, "admin1");
  assert.deepEqual(acceptPayment(ctx, b.orderId, "admin1"), { backorder: true });
  const ob = getOrder(ctx, b.orderId)!;
  assert.equal(ob.status, "PAID");
  assert.equal(ob.backorder, 1);
  assert.equal(stock(ctx, "mug"), 0, "never negative");
  assert.ok(mails(ctx).some((m) => m.subject === `Backorder: ${ob.number}`));
});

test("cancelling a paid order needs a refund note and returns exactly the stock it took", () => {
  const ctx = makeCtx();
  const { orderId } = placeOrder(ctx, cart());
  submitProof(ctx, { orderId, bytes: PNG });
  acceptPayment(ctx, orderId, "admin1");
  assert.equal(stock(ctx, "mug"), 1);
  assert.throws(() => cancelOrder(ctx, orderId, { kind: "admin", id: "a" }, { reason: "Customer asked" }), code("refund_note_required"));
  cancelOrder(ctx, orderId, { kind: "admin", id: "a" }, { reason: "Customer asked", refundNote: "Refunded 0.0003 BTC, tx abc" });
  assert.equal(getOrder(ctx, orderId)!.status, "CANCELLED");
  assert.equal(stock(ctx, "mug"), 3);
  assert.throws(() => cancelOrder(ctx, orderId, { kind: "admin", id: "a" }, { reason: "again" }), code("bad_transition"));
});

test("timers: day-3 and day-12 reminders once each, auto-cancel at day 14, paused while a proof waits", () => {
  const ctx = makeCtx();
  const unpaid = placeOrder(ctx, cart({ items: [{ productId: "tee", qty: 1 }] }));
  const waiting = placeOrder(ctx, cart({ items: [{ productId: "tee", qty: 1 }] }));
  submitProof(ctx, { orderId: waiting.orderId, bytes: PNG });

  ctx.clock.t += 3 * DAY_MS;
  assert.deepEqual(runOrderJobs(ctx), { remindedD3: 1, remindedD12: 0, cancelled: 0 });
  assert.deepEqual(runOrderJobs(ctx), { remindedD3: 0, remindedD12: 0, cancelled: 0 }, "idempotent");
  ctx.clock.t += 9 * DAY_MS; // day 12
  assert.deepEqual(runOrderJobs(ctx), { remindedD3: 0, remindedD12: 1, cancelled: 0 });
  ctx.clock.t += 2 * DAY_MS; // day 14
  assert.deepEqual(runOrderJobs(ctx), { remindedD3: 0, remindedD12: 0, cancelled: 1 });
  assert.equal(getOrder(ctx, unpaid.orderId)!.status, "CANCELLED");
  assert.equal(getOrder(ctx, waiting.orderId)!.status, "PAYMENT_SUBMITTED", "the system never cancels an order under review");
  assert.throws(() => submitProof(ctx, { orderId: unpaid.orderId, bytes: PNG }), code("bad_transition"));
});

test("the system can't cancel early", () => {
  const ctx = makeCtx();
  const { orderId } = placeOrder(ctx, cart());
  assert.throws(() => cancelOrder(ctx, orderId, { kind: "system" }, { reason: "timer" }), code("bad_transition"));
});

test("proof files are identified by content, size-limited, and refused after the deadline", () => {
  const ctx = makeCtx();
  const { orderId } = placeOrder(ctx, cart());
  assert.equal(sniffProof(new TextEncoder().encode("<svg onload=alert(1)>")), null);
  assert.equal(sniffProof(new TextEncoder().encode("%PDF-1.7"))?.mime, "application/pdf");
  assert.throws(() => submitProof(ctx, { orderId, bytes: new TextEncoder().encode("hello") }), code("bad_file"));
  assert.throws(() => submitProof(ctx, { orderId, bytes: new Uint8Array(5 * 1024 * 1024 + 1) }), code("bad_file"));
  ctx.clock.t += 14 * DAY_MS;
  assert.throws(() => submitProof(ctx, { orderId, bytes: PNG }), code("expired"));
});

test("order link tokens: valid, tampered, revoked by version bump, verifiable after key rotation", () => {
  const k1 = { version: 1, secret: "a".repeat(32) };
  const k2 = { version: 2, secret: "b".repeat(32) };
  const t = signOrderToken([k1], "o1", 1);
  assert.ok(verifyOrderToken([k1], "o1", 1, t));
  assert.ok(!verifyOrderToken([k1], "o2", 1, t), "bound to the order");
  assert.ok(!verifyOrderToken([k1], "o1", 2, t), "revoked by token_version");
  assert.ok(!verifyOrderToken([k1], "o1", 1, t.slice(0, -1) + (t.endsWith("A") ? "B" : "A")));
  assert.ok(verifyOrderToken([k2, k1], "o1", 1, t), "old key still verifies after rotation");
  assert.ok(signOrderToken([k2, k1], "o1", 1).startsWith("2."));
  assert.ok(!verifyOrderToken([k1], "o1", 1, null));
});

test("crypto amounts round up in base units", () => {
  assert.equal(toCoinBaseUnits(1, 3, 0), 1n);
  assert.equal(toCoinBaseUnits(3000, 10_000_000, 8).toString(), "30000");
  assert.equal(formatBaseUnits("30000", 8), "0.0003");
  assert.equal(formatBaseUnits(10n ** 18n, 18), "1");
});
