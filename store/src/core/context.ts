import type { Db } from "./db.ts";

export type TokenKey = { version: number; secret: string };

export type CoreConfig = {
  /** Public origin used in emailed links, e.g. https://shop.example.com */
  baseUrl: string;
  /** Where payment proofs live. Must be outside the public folder. */
  privateDir: string;
  /** Store inbox: gets new proofs, payment-detail changes, low-stock and backorder alerts. */
  storeInbox: string;
  /** First key signs new order links; the rest only verify (key rotation). */
  tokenKeys: TokenKey[];
  /** Days a PENDING_PAYMENT order has before the system cancels it. */
  payWindowDays: number;
  /** Minimum days a customer gets to re-upload after a rejected proof. */
  rejectGraceDays: number;
};

/** Everything a core function needs. `now` is injectable so tests can move the clock. */
export type Ctx = { db: Db; config: CoreConfig; now: () => number };

export type Actor = { kind: "customer" } | { kind: "system" } | { kind: "admin"; id: string };

export const actorLabel = (a: Actor) => (a.kind === "admin" ? `admin:${a.id}` : a.kind);

export const DAY_MS = 86_400_000;

/** A refusal the caller can show to the person who asked (wrong state, no shipping rule, bad file). */
export class OrderError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "OrderError";
    this.code = code;
  }
}
