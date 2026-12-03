import { test } from "node:test";
import assert from "node:assert/strict";
import { OrderError } from "./context.ts";
import { placeOrder } from "./checkout.ts";
import { getPaymentMethod, listPaymentMethods, methodChanges, setCoinPrice, updatePaymentMethod } from "./payment-methods.ts";
import { cart, makeCtx } from "./test-helpers.ts";

const code = (c: string) => (e: unknown) => e instanceof OrderError && e.code === c;
const deps = { verifyPassword: (id: string, pw: string) => id === "a1" && pw === "right-password" };
const base = { methodId: "btc", adminId: "a1", password: "right-password", ip: "203.0.113.9" };
const mails = (ctx: ReturnType<typeof makeCtx>) =>
  ctx.db.prepare("SELECT to_addr, subject, body FROM mail_outbox ORDER BY id").all() as { to_addr: string; subject: string; body: string }[];

test("a detail edit needs the password, is logged with before/after, and emails the store inbox", () => {
  const ctx = makeCtx();
  assert.throws(() => updatePaymentMethod(ctx, deps, { ...base, password: "nope", patch: { details: { address: "bc1qnew" } } }), code("bad_password"));
  assert.equal(methodChanges(ctx, "btc").length, 0, "a refused edit leaves no trace");

  const m = updatePaymentMethod(ctx, deps, { ...base, patch: { details: { address: "bc1qnewaddress" } } });
  assert.equal(m.details.address, "bc1qnewaddress");
  const [log] = methodChanges(ctx, "btc");
  assert.equal(log.admin_id, "a1");
  assert.equal(log.ip, "203.0.113.9");
  assert.match(log.before, /bc1qexample/);
  assert.match(log.after, /bc1qnewaddress/);
  const [mail] = mails(ctx);
  assert.equal(mail.to_addr, "inbox@shop.test");
  assert.match(mail.body, /bc1qexample/);
  assert.match(mail.body, /bc1qnewaddress/);
});

test("an edit never changes an order that is already placed", () => {
  const ctx = makeCtx();
  const placed = placeOrder(ctx, cart());
  updatePaymentMethod(ctx, deps, { ...base, patch: { details: { address: "bc1qattacker" }, label: "Other" } });
  const snap = ctx.db.prepare("SELECT label, details_json FROM order_payment WHERE order_id = ?").get(placed.orderId) as { label: string; details_json: string };
  assert.equal(snap.label, "Bitcoin");
  assert.match(snap.details_json, /bc1qexample/);
});

test("a method can't be enabled half-configured", () => {
  const ctx = makeCtx();
  ctx.db.exec("UPDATE payment_methods SET coin_price_cents = NULL WHERE id = 'btc'; UPDATE payment_methods SET enabled = 0 WHERE id = 'btc'");
  assert.throws(() => updatePaymentMethod(ctx, deps, { ...base, patch: { enabled: true } }), code("method_incomplete"));
  setCoinPrice(ctx, { methodId: "btc", adminId: "a1", priceCents: 9_000_000 });
  assert.equal(updatePaymentMethod(ctx, deps, { ...base, patch: { enabled: true } }).enabled, true);
  assert.throws(() => updatePaymentMethod(ctx, deps, { ...base, methodId: "bank", patch: { coin: "BTC" } }), code("not_crypto"));
});

test("unknown fields, empty patches and no-op edits are refused", () => {
  const ctx = makeCtx();
  assert.throws(() => updatePaymentMethod(ctx, deps, { ...base, patch: { id: "x" } as never }));
  assert.throws(() => updatePaymentMethod(ctx, deps, { ...base, patch: {} }), code("nothing_to_change"));
  assert.throws(() => updatePaymentMethod(ctx, deps, { ...base, patch: { label: "Bitcoin" } }), code("nothing_to_change"));
  assert.throws(() => updatePaymentMethod(ctx, deps, { ...base, methodId: "missing", patch: { label: "X" } }), code("not_found"));
});

test("the coin price moves new quotes only, is logged, and a typo-sized jump is refused", () => {
  const ctx = makeCtx();
  const old = placeOrder(ctx, cart());
  ctx.clock.t += 60_000;
  setCoinPrice(ctx, { methodId: "btc", adminId: "a1", priceCents: 12_000_000 });
  const fresh = placeOrder(ctx, cart());
  const amount = (id: string) => (ctx.db.prepare("SELECT amount_base FROM order_payment WHERE order_id = ?").get(id) as { amount_base: string }).amount_base;
  assert.equal(amount(old.orderId), "30000");
  assert.equal(amount(fresh.orderId), "25000", "$30 at $120,000/BTC");
  assert.equal(getPaymentMethod(ctx, "btc")!.coinPriceAt, ctx.clock.t);
  assert.equal(methodChanges(ctx, "btc").length, 1);
  assert.throws(() => setCoinPrice(ctx, { methodId: "btc", adminId: "a1", priceCents: 1_200_000_000 }), code("price_jump"));
  assert.throws(() => setCoinPrice(ctx, { methodId: "btc", adminId: "a1", priceCents: 0 }), code("bad_price"));
  assert.throws(() => setCoinPrice(ctx, { methodId: "bank", adminId: "a1", priceCents: 100 }), code("not_crypto"));
});

test("a disabled method is not offered at checkout", () => {
  const ctx = makeCtx();
  assert.deepEqual(listPaymentMethods(ctx, { enabledOnly: true }).map((m) => m.id), ["btc"]);
  updatePaymentMethod(ctx, deps, { ...base, patch: { enabled: false } });
  assert.deepEqual(listPaymentMethods(ctx, { enabledOnly: true }), []);
  assert.throws(() => placeOrder(ctx, cart()), code("payment_unavailable"));
});
