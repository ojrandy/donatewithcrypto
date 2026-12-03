import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/**
 * One admin account, configured by environment (ADMIN_ID, ADMIN_PASSWORD_HASH, SESSION_SECRET).
 * Session cookie = <adminId>.<expiresAt>.<hmac>. Every admin page and action calls requireAdmin() itself.
 */
export const SESSION_COOKIE = "store_admin";
const SESSION_MS = 8 * 60 * 60 * 1000;

const adminId = () => process.env.ADMIN_ID ?? "admin";
const sessionSecret = () => {
  const s = process.env.SESSION_SECRET ?? (process.env.NODE_ENV === "production" ? "" : "dev-only-session-secret-change-me-0123456789");
  if (s.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  return s;
};

/** Format: scrypt:<saltHex>:<hashHex>. Make one with `node scripts/hash-password.ts <password>`. */
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  return `scrypt:${salt.toString("hex")}:${scryptSync(password, salt, 32).toString("hex")}`;
}

export function checkPassword(adminIdArg: string, password: string): boolean {
  const stored = process.env.ADMIN_PASSWORD_HASH ?? "";
  const m = /^scrypt:([0-9a-f]{32}):([0-9a-f]{64})$/.exec(stored);
  if (!m || adminIdArg !== adminId() || password.length === 0 || password.length > 200) return false;
  const given = scryptSync(password, Buffer.from(m[1], "hex"), 32);
  return timingSafeEqual(given, Buffer.from(m[2], "hex"));
}

const sign = (payload: string) => createHmac("sha256", sessionSecret()).update(`session:${payload}`).digest("base64url");

export async function startAdminSession(): Promise<void> {
  const payload = `${adminId()}.${Date.now() + SESSION_MS}`;
  (await cookies()).set(SESSION_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MS / 1000,
  });
}

export async function endAdminSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

/** The signed-in admin's id, or null. */
export async function currentAdmin(): Promise<string | null> {
  const raw = (await cookies()).get(SESSION_COOKIE)?.value;
  const m = raw ? /^([\w-]{1,64})\.(\d{10,16})\.([A-Za-z0-9_-]{43})$/.exec(raw) : null;
  if (!m) return null;
  const given = Buffer.from(m[3]);
  const expected = Buffer.from(sign(`${m[1]}.${m[2]}`));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  if (Number(m[2]) < Date.now() || m[1] !== adminId()) return null;
  return m[1];
}

/** Use at the top of every admin page and server action. */
export async function requireAdmin(): Promise<string> {
  const id = await currentAdmin();
  if (!id) redirect("/admin/login/");
  return id;
}
