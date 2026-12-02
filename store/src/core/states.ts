import type { Actor } from "./context.ts";

export const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAYMENT_SUBMITTED",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

type Rule = { from: OrderStatus; to: OrderStatus; actors: Actor["kind"][] };

/**
 * The only moves an order can make. Anything not listed here is refused by transition().
 * Mirrors the "Order states" table in the approved architecture doc.
 */
export const TRANSITIONS: readonly Rule[] = [
  { from: "PENDING_PAYMENT", to: "PAYMENT_SUBMITTED", actors: ["customer"] },
  { from: "PAYMENT_SUBMITTED", to: "PAID", actors: ["admin"] },
  { from: "PAYMENT_SUBMITTED", to: "PENDING_PAYMENT", actors: ["admin"] }, // proof rejected
  { from: "PAID", to: "PROCESSING", actors: ["admin"] },
  { from: "PROCESSING", to: "SHIPPED", actors: ["admin"] },
  { from: "SHIPPED", to: "DELIVERED", actors: ["admin"] },
  { from: "PENDING_PAYMENT", to: "CANCELLED", actors: ["admin", "system"] },
  { from: "PAYMENT_SUBMITTED", to: "CANCELLED", actors: ["admin"] }, // never the system: the review delay is ours
  { from: "PAID", to: "CANCELLED", actors: ["admin"] },
  { from: "PROCESSING", to: "CANCELLED", actors: ["admin"] },
];

export function canTransition(from: OrderStatus, to: OrderStatus, actor: Actor["kind"]): boolean {
  return TRANSITIONS.some((r) => r.from === from && r.to === to && r.actors.includes(actor));
}

/** Statuses at which stock may have been taken, so a cancel must return it. */
export const STOCK_TAKEN_STATUSES: readonly OrderStatus[] = ["PAID", "PROCESSING"];
