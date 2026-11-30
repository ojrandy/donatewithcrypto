import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { sealData, unsealData } from "iron-session";
import { eq } from "drizzle-orm";
import { getDb, schema } from "./db";

const COOKIE = "dc_admin";
const MAX_AGE = 60 * 60 * 12; // 12 hours

function password() {
  const p = process.env.SESSION_SECRET;
  if (p && p.length >= 32) return p;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET (32+ chars) is required in production");
  return "dev-only-session-secret-change-me-0123456789";
}

type Session = { userId: string; exp: number };

export async function createSession(userId: string) {
  const exp = Date.now() + MAX_AGE * 1000;
  const sealed = await sealData({ userId, exp } satisfies Session, { password: password(), ttl: MAX_AGE });
  (await cookies()).set(COOKIE, sealed, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export type AdminUser = { id: string; email: string; name: string };

/** Returns the signed-in admin or null. Reads the request — call inside a Suspense boundary. */
export async function getAdmin(): Promise<AdminUser | null> {
  await connection(); // session checks read the clock — always render at request time
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  try {
    const s = await unsealData<Session>(raw, { password: password(), ttl: MAX_AGE });
    if (!s.userId || s.exp < Date.now()) return null;
    const db = await getDb();
    const [u] = await db
      .select({ id: schema.adminUsers.id, email: schema.adminUsers.email, name: schema.adminUsers.name })
      .from(schema.adminUsers)
      .where(eq(schema.adminUsers.id, s.userId));
    return u ?? null;
  } catch {
    return null;
  }
}

/** Data-access-layer guard: every admin page and server action calls this. */
export async function requireAdmin(): Promise<AdminUser> {
  const u = await getAdmin();
  if (!u) redirect("/admin/login/");
  return u;
}
