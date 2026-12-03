import { test } from "node:test";
import assert from "node:assert/strict";
import { ZodError } from "zod";
import { OrderError } from "./context.ts";
import { placeOrder } from "./checkout.ts";
import { acceptPayment } from "./orders.ts";
import { submitProof } from "./proofs.ts";
import { catalogChanges, createProduct, getProduct, listProducts, setStockCounting, updateProduct } from "./catalog.ts";
import { PNG, cart, makeCtx } from "./test-helpers.ts";

const code = (c: string) => (e: unknown) => e instanceof OrderError && e.code === c;
const cell = (over = {}) => ({ warehouseId: "us", priceCents: 1500, onHand: 5, lowStockAt: 1, ...over });
const mailSubjects = (ctx: ReturnType<typeof makeCtx>) => (ctx.db.prepare("SELECT subject FROM mail_outbox").all() as { subject: string }[]).map((m) => m.subject);

test("a new product can be bought: price, stock and shipping weight all apply", () => {
  const ctx = makeCtx();
  const p = createProduct(ctx, "a1", { sku: "cap-1", name: "Cap", weightG: 150, active: true, cells: [cell()] });
  assert.equal(p.id, "cap-1");
  assert.equal(p.sku, "CAP-1");
  const placed = placeOrder(ctx, cart({ items: [{ productId: "cap-1", qty: 2 }] }));
  const o = ctx.db.prepare("SELECT subtotal_cents FROM orders WHERE id = ?").get(placed.orderId) as { subtotal_cents: number };
  assert.equal(o.subtotal_cents, 3000);
  assert.equal(catalogChanges(ctx, "cap-1").length, 1);
});

test("SKU rules: unique, tidy, and bad input is refused", () => {
  const ctx = makeCtx();
  assert.throws(() => createProduct(ctx, "a1", { sku: "mug-1", name: "Dupe", weightG: 1, active: true, cells: [] }), code("sku_taken"));
  assert.throws(() => createProduct(ctx, "a1", { sku: "no spaces!", name: "X", weightG: 1, active: true, cells: [] }), ZodError);
  assert.throws(() => createProduct(ctx, "a1", { sku: "OK-1", name: "  ", weightG: 1, active: true, cells: [] }), ZodError);
  assert.throws(() => createProduct(ctx, "a1", { sku: "OK-2", name: "X", weightG: 1.5, active: true, cells: [] }), ZodError);
  assert.throws(() => createProduct(ctx, "a1", { sku: "OK-3", name: "X", weightG: 1, active: true, cells: [cell({ priceCents: -5 })] }), ZodError);
  assert.equal(getProduct(ctx, "ok-1"), null, "a refused create leaves nothing behind");
});

test("a price edit moves new orders only; placed orders keep their price", () => {
  const ctx = makeCtx();
  const old = placeOrder(ctx, cart({ items: [{ productId: "mug", qty: 1 }] }));
  const mug = getProduct(ctx, "mug")!;
  updateProduct(ctx, "a1", "mug", { name: mug.name, weightG: mug.weightG, active: true, cells: [cell({ priceCents: 9900, onHand: 3, expectedOnHand: 3 })] });
  const fresh = placeOrder(ctx, cart({ items: [{ productId: "mug", qty: 1 }] }));
  const sub = (id: string) => (ctx.db.prepare("SELECT subtotal_cents FROM orders WHERE id = ?").get(id) as { subtotal_cents: number }).subtotal_cents;
  assert.equal(sub(old.orderId), 1250);
  assert.equal(sub(fresh.orderId), 9900);
});

test("deactivating hides the product from the shop and checkout, and emails the inbox", () => {
  const ctx = makeCtx();
  const tee = getProduct(ctx, "tee")!;
  updateProduct(ctx, "a1", "tee", { name: tee.name, weightG: tee.weightG, active: false, cells: [] });
  assert.equal(listProducts(ctx).some((p) => p.id === "tee"), false);
  assert.equal(listProducts(ctx, { includeInactive: true }).some((p) => p.id === "tee"), true);
  assert.throws(() => placeOrder(ctx, cart({ items: [{ productId: "tee", qty: 1 }] })));
  assert.deepEqual(mailSubjects(ctx), ["Product deactivated: T-shirt"]);
});

test("a stock edit made on a stale page is refused instead of overwriting a sale", () => {
  const ctx = makeCtx();
  const mug = getProduct(ctx, "mug")!;
  const seen = mug.cells[0].onHand!; // the admin opens the page: 3 on hand
  const placed = placeOrder(ctx, cart({ items: [{ productId: "mug", qty: 2 }] }));
  submitProof(ctx, { orderId: placed.orderId, bytes: PNG });
  acceptPayment(ctx, placed.orderId, "a1"); // meanwhile an order is paid: 1 on hand
  const save = (expectedOnHand: number) =>
    updateProduct(ctx, "a1", "mug", { name: "Mug v2", weightG: mug.weightG, active: true, cells: [cell({ priceCents: 1250, onHand: 10, expectedOnHand })] });
  assert.throws(() => save(seen), code("stock_changed"));
  assert.equal(getProduct(ctx, "mug")!.name, "Mug","the refused save changed nothing, not even the name");
  assert.equal(getProduct(ctx, "mug")!.cells[0].onHand, 1);
  save(1);
  assert.equal(getProduct(ctx, "mug")!.cells[0].onHand, 10);
});

test("no-op saves, unknown products and unknown warehouses are refused", () => {
  const ctx = makeCtx();
  const mug = getProduct(ctx, "mug")!;
  assert.throws(() => updateProduct(ctx, "a1", "mug", { name: mug.name, weightG: mug.weightG, active: true, cells: [] }), code("nothing_to_change"));
  assert.throws(() => updateProduct(ctx, "a1", "ghost", { name: "x", weightG: 1, active: true, cells: [] }), code("not_found"));
  assert.throws(() => updateProduct(ctx, "a1", "mug", { name: "Mug 2", weightG: 400, active: true, cells: [cell({ warehouseId: "mars" })] }), code("bad_warehouse"));
});

test("turning stock counting off is logged", () => {
  const ctx = makeCtx();
  setStockCounting(ctx, "a1", false);
  assert.equal((ctx.db.prepare("SELECT value FROM settings WHERE key = 'stock_counting'").get() as { value: string }).value, "0");
  assert.equal(catalogChanges(ctx, "*").length, 1);
});
