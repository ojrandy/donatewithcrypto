import { z } from "zod";
import { tx } from "./db.ts";
import { type Ctx, OrderError } from "./context.ts";
import { queueMail } from "./outbox.ts";

/**
 * Manual payment methods (crypto, bank, p2p, other) and who may change them.
 * Orders never read this table after checkout (they read their own order_payment snapshot),
 * so an edit here can't move money that is already promised to a customer.
 */

export type PaymentMethod = {
  id: string;
  type: "crypto" | "bank" | "p2p" | "other";
  label: string;
  enabled: boolean;
  instructions: string;
  details: Record<string, string>;
  coin: string | null;
  coinDecimals: number | null;
  coinPriceCents: number | null;
  coinPriceAt: number | null;
};

type Row = {
  id: string;
  type: PaymentMethod["type"];
  label: string;
  enabled: number;
  instructions: string;
  details_json: string;
  coin: string | null;
  coin_decimals: number | null;
  coin_price_cents: number | null;
  coin_price_at: number | null;
};

const toMethod = (r: Row): PaymentMethod => ({
  id: r.id,
  type: r.type,
  label: r.label,
  enabled: r.enabled === 1,
  instructions: r.instructions,
  details: JSON.parse(r.details_json) as Record<string, string>,
  coin: r.coin,
  coinDecimals: r.coin_decimals,
  coinPriceCents: r.coin_price_cents,
  coinPriceAt: r.coin_price_at,
});

export function listPaymentMethods(ctx: Ctx, opts: { enabledOnly?: boolean } = {}): PaymentMethod[] {
  const rows = ctx.db.prepare(`SELECT * FROM payment_methods ${opts.enabledOnly ? "WHERE enabled = 1" : ""} ORDER BY label`).all() as Row[];
  return rows.map(toMethod);
}

export function getPaymentMethod(ctx: Ctx, id: string): PaymentMethod | null {
  const r = ctx.db.prepare("SELECT * FROM payment_methods WHERE id = ?").get(id) as Row | undefined;
  return r ? toMethod(r) : null;
}

const detailsSchema = z
  .record(z.string().min(1).max(40), z.string().trim().min(1).max(200))
  .refine((d) => Object.keys(d).length <= 10, "Too many detail fields.");

/** Fields whose change needs the admin to type their password again. */
const SENSITIVE = ["enabled", "label", "instructions", "details", "coin", "coinDecimals"] as const;

export const methodPatch = z
  .object({
    enabled: z.boolean(),
    label: z.string().trim().min(1).max(80),
    instructions: z.string().trim().max(2000),
    details: detailsSchema,
    coin: z.string().trim().toUpperCase().min(2).max(10).nullable(),
    coinDecimals: z.number().int().min(0).max(36).nullable(),
  })
  .partial()
  .strict();
export type MethodPatch = z.input<typeof methodPatch>;

export type EditDeps = {
  /** Checks the admin's current password on the server. The caller owns auth; the core only asks. */
  verifyPassword: (adminId: string, password: string) => boolean;
};

const fail = (code: string, msg: string) => new OrderError(code, msg);

function assertUsable(m: PaymentMethod): void {
  if (!m.enabled) return;
  if (Object.keys(m.details).length === 0) throw fail("method_incomplete", "Add the payment details before enabling this method.");
  if (m.type === "crypto") {
    if (!m.details.address) throw fail("method_incomplete", "A crypto method needs a wallet address.");
    if (!m.coin || m.coinDecimals == null) throw fail("method_incomplete", "A crypto method needs a coin and its decimals.");
    if (!m.coinPriceCents) throw fail("method_incomplete", "Set the coin price before enabling this method.");
  }
}

function record(ctx: Ctx, adminId: string, ip: string | null | undefined, before: PaymentMethod, after: PaymentMethod, what: string): void {
  ctx.db
    .prepare("INSERT INTO payment_method_changes (method_id, admin_id, before, after, ip, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(before.id, adminId, JSON.stringify(before), JSON.stringify(after), ip ?? null, ctx.now());
  const lines = [
    `${what} on payment method "${before.label}" (${before.id}) by admin ${adminId}${ip ? ` from ${ip}` : ""}.`,
    "",
    "Before:",
    JSON.stringify(before, null, 2),
    "",
    "After:",
    JSON.stringify(after, null, 2),
    "",
    "If you didn't expect this, change the admin password now. Orders already placed keep their original payment details.",
  ];
  queueMail(ctx.db, ctx.now(), ctx.config.storeInbox, `Payment details changed: ${before.label}`, lines.join("\n"));
}

/**
 * Edits label, instructions, wallet/IBAN details, coin or the enabled flag.
 * Requires the admin's password, writes payment_method_changes and emails the store inbox, all in one transaction.
 */
export function updatePaymentMethod(
  ctx: Ctx,
  deps: EditDeps,
  args: { methodId: string; adminId: string; password: string; patch: MethodPatch; ip?: string | null },
): PaymentMethod {
  const patch = methodPatch.parse(args.patch);
  if (!SENSITIVE.some((k) => k in patch)) throw fail("nothing_to_change", "Nothing to change.");
  if (!deps.verifyPassword(args.adminId, args.password)) throw fail("bad_password", "That password isn't right.");

  return tx(ctx.db, () => {
    const before = getPaymentMethod(ctx, args.methodId);
    if (!before) throw fail("not_found", "Payment method not found.");
    if (before.type !== "crypto" && (patch.coin || patch.coinDecimals != null)) throw fail("not_crypto", "Only a crypto method has a coin.");

    const after: PaymentMethod = {
      ...before,
      ...(patch.enabled !== undefined && { enabled: patch.enabled }),
      ...(patch.label !== undefined && { label: patch.label }),
      ...(patch.instructions !== undefined && { instructions: patch.instructions }),
      ...(patch.details !== undefined && { details: patch.details }),
      ...(patch.coin !== undefined && { coin: patch.coin }),
      ...(patch.coinDecimals !== undefined && { coinDecimals: patch.coinDecimals }),
    };
    if (JSON.stringify(before) === JSON.stringify(after)) throw fail("nothing_to_change", "Nothing to change.");
    assertUsable(after);

    ctx.db
      .prepare("UPDATE payment_methods SET enabled = ?, label = ?, instructions = ?, details_json = ?, coin = ?, coin_decimals = ? WHERE id = ?")
      .run(after.enabled ? 1 : 0, after.label, after.instructions, JSON.stringify(after.details), after.coin, after.coinDecimals, after.id);
    record(ctx, args.adminId, args.ip, before, after, "Edit");
    return after;
  });
}

/**
 * Sets today's price of one whole coin. Routine, so no password, but logged and emailed like any other change.
 * New orders quote at this price; placed orders keep theirs.
 */
export function setCoinPrice(ctx: Ctx, args: { methodId: string; adminId: string; priceCents: number; ip?: string | null }): PaymentMethod {
  if (!Number.isSafeInteger(args.priceCents) || args.priceCents <= 0) throw fail("bad_price", "The price must be a positive amount in cents.");
  return tx(ctx.db, () => {
    const before = getPaymentMethod(ctx, args.methodId);
    if (!before) throw fail("not_found", "Payment method not found.");
    if (before.type !== "crypto") throw fail("not_crypto", "Only a crypto method has a coin price.");
    if (before.coinPriceCents && Math.abs(args.priceCents - before.coinPriceCents) / before.coinPriceCents > 0.5) {
      throw fail("price_jump", "That price differs from the current one by more than 50%. Check for a typo.");
    }
    const after = { ...before, coinPriceCents: args.priceCents, coinPriceAt: ctx.now() };
    ctx.db.prepare("UPDATE payment_methods SET coin_price_cents = ?, coin_price_at = ? WHERE id = ?").run(after.coinPriceCents, after.coinPriceAt, after.id);
    record(ctx, args.adminId, args.ip, before, after, "Coin price update");
    return after;
  });
}

/** The change history for one method, newest first (for the admin audit view). */
export function methodChanges(ctx: Ctx, methodId: string, limit = 50) {
  return ctx.db
    .prepare("SELECT id, admin_id, before, after, ip, created_at FROM payment_method_changes WHERE method_id = ? ORDER BY id DESC LIMIT ?")
    .all(methodId, limit) as { id: number; admin_id: string; before: string; after: string; ip: string | null; created_at: number }[];
}
