import type { OrderStatus } from "./states.ts";

/**
 * Order events for optional modules (affiliates, reviews, accounts...). They are emitted only
 * AFTER the transaction commits, and a listener that throws never affects the order.
 * The core never imports a module; modules call onOrderEvent() at startup.
 */
export type OrderEvent =
  | { type: "order.placed"; orderId: string; at: number }
  | { type: "order.paid"; orderId: string; at: number; backorder: boolean }
  | { type: "order.delivered"; orderId: string; at: number }
  | { type: "order.cancelled"; orderId: string; at: number; fromStatus: OrderStatus };

type Listener = (e: OrderEvent) => void | Promise<void>;
const listeners = new Set<Listener>();

export function onOrderEvent(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emitOrderEvents(events: OrderEvent[]): void {
  for (const e of events) {
    for (const fn of listeners) {
      try {
        Promise.resolve(fn(e)).catch((err) => console.error(`[orders] listener failed on ${e.type}`, err));
      } catch (err) {
        console.error(`[orders] listener failed on ${e.type}`, err);
      }
    }
  }
}
