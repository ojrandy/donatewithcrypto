import { createHmac, timingSafeEqual } from "node:crypto";
import type { TokenKey } from "./context.ts";

/**
 * Order links: /order/<id>/?t=<keyVersion>.<base64url hmac>
 * The MAC covers the order id and the order's token_version, so bumping token_version revokes
 * every link sent so far. Old keys stay in the list to verify links signed before a rotation.
 */
function mac(secret: string, orderId: string, tokenVersion: number) {
  return createHmac("sha256", secret).update(`order:${orderId}.${tokenVersion}`).digest();
}

export function signOrderToken(keys: TokenKey[], orderId: string, tokenVersion: number): string {
  const key = keys[0];
  if (!key || key.secret.length < 32) throw new Error("order token key missing or shorter than 32 chars");
  return `${key.version}.${mac(key.secret, orderId, tokenVersion).toString("base64url")}`;
}

export function verifyOrderToken(keys: TokenKey[], orderId: string, tokenVersion: number, token: string | null | undefined): boolean {
  if (!token) return false;
  const m = /^(\d{1,6})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!m) return false;
  const key = keys.find((k) => k.version === Number(m[1]));
  if (!key) return false;
  const given = Buffer.from(m[2], "base64url");
  const expected = mac(key.secret, orderId, tokenVersion);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
