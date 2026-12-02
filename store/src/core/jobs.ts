import { tx } from "./db.ts";
import { type Ctx, DAY_MS, OrderError } from "./context.ts";
import { queueMail } from "./outbox.ts";
import { cancelOrder, orderLink, writeEvent, type OrderRow } from "./orders.ts";

/**
 * Reminders and auto-cancel. Safe to run as often as you like: each reminder is recorded as an
 * order event and never sent twice, and every query filters on PENDING_PAYMENT, so the clock
 * effectively pauses while a proof waits for review.
 */
export function runOrderJobs(ctx: Ctx): { remindedD3: number; remindedD12: number; cancelled: number } {
  const now = ctx.now();
  const noEvent = (kind: string) => `NOT EXISTS (SELECT 1 FROM order_events e WHERE e.order_id = o.id AND e.kind = '${kind}')`;

  const remind = (kind: "reminder_d3" | "reminder_d12", rows: OrderRow[], subject: (o: OrderRow) => string, body: (o: OrderRow) => string) => {
    let n = 0;
    for (const o of rows) {
      tx(ctx.db, () => {
        const fresh = ctx.db.prepare(`SELECT o.* FROM orders o WHERE o.id = ? AND o.status = 'PENDING_PAYMENT' AND ${noEvent(kind)}`).get(o.id) as
          | OrderRow
          | undefined;
        if (!fresh) return;
        writeEvent(ctx, o.id, kind, { kind: "system" });
        queueMail(ctx.db, now, o.email, subject(fresh), body(fresh));
        n++;
      });
    }
    return n;
  };

  const d3 = ctx.db
    .prepare(`SELECT o.* FROM orders o WHERE o.status = 'PENDING_PAYMENT' AND o.created_at <= ? AND o.pay_deadline_at > ? AND ${noEvent("reminder_d3")}`)
    .all(now - 3 * DAY_MS, now) as OrderRow[];
  const remindedD3 = remind(
    "reminder_d3",
    d3,
    (o) => `Reminder: order ${o.number} is waiting for payment`,
    (o) => `Your order ${o.number} is still waiting for payment. Pay and upload your proof here:\n${orderLink(ctx, o)}`,
  );

  const d12 = ctx.db
    .prepare(`SELECT o.* FROM orders o WHERE o.status = 'PENDING_PAYMENT' AND o.pay_deadline_at - ? <= ? AND o.pay_deadline_at > ? AND ${noEvent("reminder_d12")}`)
    .all(2 * DAY_MS, now, now) as OrderRow[];
  const remindedD12 = remind(
    "reminder_d12",
    d12,
    (o) => `2 days left to pay for order ${o.number}`,
    (o) => `Order ${o.number} will be cancelled on ${new Date(o.pay_deadline_at).toUTCString()} unless we receive your payment proof:\n${orderLink(ctx, o)}`,
  );

  const due = ctx.db.prepare("SELECT id FROM orders WHERE status = 'PENDING_PAYMENT' AND pay_deadline_at <= ?").all(now) as { id: string }[];
  let cancelled = 0;
  for (const { id } of due) {
    try {
      cancelOrder(ctx, id, { kind: "system" }, { reason: "Not paid within the payment window." });
      cancelled++;
    } catch (err) {
      if (!(err instanceof OrderError)) throw err; // someone else moved it first: fine
    }
  }
  return { remindedD3, remindedD12, cancelled };
}
