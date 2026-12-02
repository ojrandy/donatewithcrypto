import { tx } from "./db.ts";
import { type Actor, type Ctx, DAY_MS, OrderError, actorLabel } from "./context.ts";
import { canTransition, STOCK_TAKEN_STATUSES, type OrderStatus } from "./states.ts";
import { emitOrderEvents, type OrderEvent } from "./events.ts";
import { queueMail } from "./outbox.ts";
import { signOrderToken, verifyOrderToken } from "./order-token.ts";

export type OrderRow = {
  id: string;
  number: string;
  status: OrderStatus;
  warehouse_id: string;
  currency: string;
  subtotal_cents: number;
  shipping_cents: number;
  total_cents: number;
  email: string;
  customer_id: string | null;
  affiliate_id: string | null;
  pay_deadline_at: number;
  token_version: number;
  stock_short: number;
  backorder: number;
  cancel_reason: string | null;
  refund_note: string | null;
  created_at: number;
  updated_at: number;
};

/* --------------------------------------------------------------------------- shared helpers */

export function getOrder(ctx: Ctx, orderId: string): OrderRow | null {
  return (ctx.db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as OrderRow | undefined) ?? null;
}

function mustGetOrder(ctx: Ctx, orderId: string): OrderRow {
  const o = getOrder(ctx, orderId);
  if (!o) throw new OrderError("not_found", "Order not found.");
  return o;
}

export function orderLink(ctx: Ctx, o: Pick<OrderRow, "id" | "token_version">): string {
  const t = signOrderToken(ctx.config.tokenKeys, o.id, o.token_version);
  return `${ctx.config.baseUrl}/order/${o.id}/?t=${encodeURIComponent(t)}`;
}

/** True when the token in an order link is valid for this order (customer access without login). */
export function verifyOrderAccess(ctx: Ctx, orderId: string, token: string | null | undefined): boolean {
  const o = getOrder(ctx, orderId);
  return !!o && verifyOrderToken(ctx.config.tokenKeys, o.id, o.token_version, token);
}

/** Revokes every link sent for this order so far. Returns the new link. */
export function rotateOrderLink(ctx: Ctx, orderId: string): string {
  return tx(ctx.db, () => {
    ctx.db.prepare("UPDATE orders SET token_version = token_version + 1 WHERE id = ?").run(orderId);
    return orderLink(ctx, mustGetOrder(ctx, orderId));
  });
}

export function stockCountingOn(ctx: Ctx): boolean {
  const r = ctx.db.prepare("SELECT value FROM settings WHERE key = 'stock_counting'").get() as { value: string } | undefined;
  return r?.value === "1";
}

export function writeEvent(
  ctx: Ctx,
  orderId: string,
  kind: string,
  actor: Actor,
  e: { from?: OrderStatus | null; to?: OrderStatus | null; reason?: string | null } = {},
): void {
  ctx.db
    .prepare("INSERT INTO order_events (order_id, kind, from_status, to_status, actor, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(orderId, kind, e.from ?? null, e.to ?? null, actorLabel(actor), e.reason ?? null, ctx.now());
}

type Extra = Partial<Pick<OrderRow, "pay_deadline_at" | "backorder" | "stock_short" | "cancel_reason" | "refund_note">>;
const EXTRA_COLUMNS = new Set(["pay_deadline_at", "backorder", "stock_short", "cancel_reason", "refund_note"]);

/**
 * THE state change. Must run inside tx(). Refuses any move not in TRANSITIONS, and uses
 * `WHERE status = <expected>` so a concurrent change (two admins, admin vs. timer) makes this one fail.
 */
export function move(ctx: Ctx, o: OrderRow, to: OrderStatus, actor: Actor, reason?: string | null, extra: Extra = {}): OrderRow {
  if (!canTransition(o.status, to, actor.kind)) {
    throw new OrderError("bad_transition", `An order in ${o.status} can't move to ${to} (${actor.kind}).`);
  }
  const cols = Object.keys(extra).filter((k) => EXTRA_COLUMNS.has(k));
  const sets = ["status = ?", "updated_at = ?", ...cols.map((c) => `${c} = ?`)].join(", ");
  const values = cols.map((c) => extra[c as keyof Extra] ?? null);
  const res = ctx.db
    .prepare(`UPDATE orders SET ${sets} WHERE id = ? AND status = ?`)
    .run(to, ctx.now(), ...values, o.id, o.status);
  if (res.changes !== 1) throw new OrderError("conflict", "This order was changed by someone else. Reload and try again.");
  writeEvent(ctx, o.id, "transition", actor, { from: o.status, to, reason });
  return { ...o, ...extra, status: to, updated_at: ctx.now() };
}

/* --------------------------------------------------------------------------- stock */

type ItemRow = { line: number; product_id: string; name: string; qty: number; stock_taken: number };

function items(ctx: Ctx, orderId: string): ItemRow[] {
  return ctx.db.prepare("SELECT line, product_id, name, qty, stock_taken FROM order_items WHERE order_id = ? ORDER BY line").all(orderId) as ItemRow[];
}

/** Decrements stock at PAID. A line that can't be covered is left untaken and flags the order as backorder. */
function takeStock(ctx: Ctx, o: OrderRow): boolean {
  if (!stockCountingOn(ctx)) return false;
  let backorder = false;
  for (const it of items(ctx, o.id)) {
    const level = ctx.db
      .prepare("SELECT on_hand, low_stock_at FROM stock_levels WHERE product_id = ? AND warehouse_id = ?")
      .get(it.product_id, o.warehouse_id) as { on_hand: number; low_stock_at: number } | undefined;
    const res = ctx.db
      .prepare("UPDATE stock_levels SET on_hand = on_hand - ? WHERE product_id = ? AND warehouse_id = ? AND on_hand >= ?")
      .run(it.qty, it.product_id, o.warehouse_id, it.qty);
    if (res.changes !== 1 || !level) {
      backorder = true;
      continue;
    }
    ctx.db.prepare("UPDATE order_items SET stock_taken = 1 WHERE order_id = ? AND line = ?").run(o.id, it.line);
    const after = level.on_hand - it.qty;
    if (level.on_hand > level.low_stock_at && after <= level.low_stock_at) {
      queueMail(ctx.db, ctx.now(), ctx.config.storeInbox, `Low stock: ${it.name}`, `${it.name} is down to ${after} in warehouse ${o.warehouse_id}.`);
    }
  }
  return backorder;
}

function returnStock(ctx: Ctx, o: OrderRow): void {
  for (const it of items(ctx, o.id)) {
    if (!it.stock_taken) continue;
    ctx.db.prepare("UPDATE stock_levels SET on_hand = on_hand + ? WHERE product_id = ? AND warehouse_id = ?").run(it.qty, it.product_id, o.warehouse_id);
    ctx.db.prepare("UPDATE order_items SET stock_taken = 0 WHERE order_id = ? AND line = ?").run(o.id, it.line);
  }
}

/* --------------------------------------------------------------------------- admin review */

function pendingProofId(ctx: Ctx, orderId: string): string | null {
  const r = ctx.db.prepare("SELECT id FROM payment_proofs WHERE order_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1").get(orderId) as
    | { id: string }
    | undefined;
  return r?.id ?? null;
}

export function acceptPayment(ctx: Ctx, orderId: string, adminId: string): { backorder: boolean } {
  const actor: Actor = { kind: "admin", id: adminId };
  const out = tx(ctx.db, () => {
    const o = mustGetOrder(ctx, orderId);
    const proofId = pendingProofId(ctx, o.id);
    if (o.status !== "PAYMENT_SUBMITTED" || !proofId) throw new OrderError("bad_transition", "There is no payment proof waiting for review.");
    ctx.db.prepare("UPDATE payment_proofs SET status = 'accepted', reviewer_id = ?, reviewed_at = ? WHERE id = ?").run(adminId, ctx.now(), proofId);
    const backorder = takeStock(ctx, o);
    const paid = move(ctx, o, "PAID", actor, null, { backorder: backorder ? 1 : 0 });
    queueMail(ctx.db, ctx.now(), o.email, `Payment confirmed: order ${o.number}`, `We've confirmed your payment for order ${o.number}.\n\n${orderLink(ctx, paid)}`);
    if (backorder) {
      queueMail(ctx.db, ctx.now(), ctx.config.storeInbox, `Backorder: ${o.number}`, `Order ${o.number} is PAID but stock ran out for at least one line. Restock or cancel with a refund.`);
    }
    return { backorder };
  });
  emitOrderEvents([{ type: "order.paid", orderId, at: ctx.now(), backorder: out.backorder }]);
  return out;
}

export function rejectPayment(ctx: Ctx, orderId: string, adminId: string, reason: string): void {
  const why = reason.trim();
  if (why.length < 3) throw new OrderError("reason_required", "Give the customer a reason for the rejection.");
  tx(ctx.db, () => {
    const o = mustGetOrder(ctx, orderId);
    const proofId = pendingProofId(ctx, o.id);
    if (o.status !== "PAYMENT_SUBMITTED" || !proofId) throw new OrderError("bad_transition", "There is no payment proof waiting for review.");
    ctx.db
      .prepare("UPDATE payment_proofs SET status = 'rejected', reviewer_id = ?, reviewed_at = ?, reason = ? WHERE id = ?")
      .run(adminId, ctx.now(), why, proofId);
    const deadline = Math.max(o.pay_deadline_at, ctx.now() + ctx.config.rejectGraceDays * DAY_MS);
    const back = move(ctx, o, "PENDING_PAYMENT", { kind: "admin", id: adminId }, why, { pay_deadline_at: deadline, stock_short: 0 });
    queueMail(
      ctx.db,
      ctx.now(),
      o.email,
      `Payment proof not accepted: order ${o.number}`,
      `We couldn't accept your payment proof for order ${o.number}.\n\nReason: ${why}\n\nYou can upload a new proof until ${new Date(deadline).toUTCString()}:\n${orderLink(ctx, back)}`,
    );
  });
}

/* --------------------------------------------------------------------------- fulfilment */

export function startProcessing(ctx: Ctx, orderId: string, adminId: string): void {
  tx(ctx.db, () => {
    move(ctx, mustGetOrder(ctx, orderId), "PROCESSING", { kind: "admin", id: adminId });
  });
}

export function markShipped(ctx: Ctx, orderId: string, adminId: string, t: { carrier: string; trackingNumber: string; trackingUrl?: string | null }): void {
  const carrier = t.carrier.trim();
  const number = t.trackingNumber.trim();
  if (!carrier || !number) throw new OrderError("tracking_required", "Carrier and tracking number are required.");
  const url = t.trackingUrl?.trim() || null;
  if (url && !/^https?:\/\//i.test(url)) throw new OrderError("bad_url", "The tracking link must start with http:// or https://.");
  tx(ctx.db, () => {
    const o = mustGetOrder(ctx, orderId);
    const shipped = move(ctx, o, "SHIPPED", { kind: "admin", id: adminId });
    ctx.db.prepare("UPDATE order_shipping SET carrier = ?, tracking_number = ?, tracking_url = ? WHERE order_id = ?").run(carrier, number, url, o.id);
    queueMail(
      ctx.db,
      ctx.now(),
      o.email,
      `Shipped: order ${o.number}`,
      `Order ${o.number} has shipped with ${carrier}. Tracking number: ${number}${url ? `\nTrack it: ${url}` : ""}\n\n${orderLink(ctx, shipped)}`,
    );
  });
}

export function markDelivered(ctx: Ctx, orderId: string, adminId: string): void {
  tx(ctx.db, () => {
    move(ctx, mustGetOrder(ctx, orderId), "DELIVERED", { kind: "admin", id: adminId });
  });
  emitOrderEvents([{ type: "order.delivered", orderId, at: ctx.now() }]);
}

/* --------------------------------------------------------------------------- cancel */

export function cancelOrder(ctx: Ctx, orderId: string, actor: Actor, opts: { reason: string; refundNote?: string | null }): void {
  const reason = opts.reason.trim();
  if (reason.length < 3) throw new OrderError("reason_required", "A cancellation reason is required.");
  const event = tx(ctx.db, (): OrderEvent => {
    const o = mustGetOrder(ctx, orderId);
    if (actor.kind === "system" && (o.status !== "PENDING_PAYMENT" || ctx.now() < o.pay_deadline_at)) {
      throw new OrderError("bad_transition", "The system only cancels unpaid orders past their deadline.");
    }
    const refundNote = opts.refundNote?.trim() || null;
    const wasPaid = STOCK_TAKEN_STATUSES.includes(o.status);
    if (wasPaid && !refundNote) throw new OrderError("refund_note_required", "This order was paid: record how the refund is handled.");
    const cancelled = move(ctx, o, "CANCELLED", actor, reason, { cancel_reason: reason, refund_note: refundNote });
    if (wasPaid) returnStock(ctx, o);
    ctx.db
      .prepare("UPDATE payment_proofs SET status = 'rejected', reason = 'Order cancelled', reviewed_at = ? WHERE order_id = ? AND status = 'pending'")
      .run(ctx.now(), o.id);
    queueMail(
      ctx.db,
      ctx.now(),
      o.email,
      `Order ${o.number} cancelled`,
      `Order ${o.number} has been cancelled.\n\nReason: ${reason}${refundNote ? `\nRefund: ${refundNote}` : ""}\n\n${orderLink(ctx, cancelled)}`,
    );
    return { type: "order.cancelled", orderId, at: ctx.now(), fromStatus: o.status };
  });
  emitOrderEvents([event]);
}
