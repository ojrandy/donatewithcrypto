"use server";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { and, count, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { getDb, schema } from "@/lib/db";
import { createSession, destroySession, requireAdmin } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";
import { emailHtml, notifyAddress, sendMail } from "@/lib/mail";
import { TAGS } from "@/lib/data";
import { addressProblem } from "@/lib/wallet";
import { longDate, money2 } from "@/lib/format";
import { site } from "@/lib/site";
import type { CauseStorySection } from "@/lib/db/schema";

export type FormState = { ok: boolean; message?: string } | null;
const fail = (message: string): FormState => ({ ok: false, message });

/* ============================================================================ auth */

let dummyHash: string | undefined;

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  if (!(await rateLimit("admin-login", 8, 900))) return fail("Too many attempts. Try again in 15 minutes.");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const db = await getDb();
  const [user] = await db.select().from(schema.adminUsers).where(eq(schema.adminUsers.email, email));
  // Always run bcrypt so response time doesn't reveal whether the email exists.
  dummyHash ??= await bcrypt.hash("timing-equalizer", 12);
  const ok = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);
  if (!user || !ok) return fail("Incorrect email or password.");
  await createSession(user.id);
  redirect("/admin/");
}

export async function logout() {
  await destroySession();
  redirect("/admin/login/");
}

async function verifyPassword(userId: string, password: string) {
  const db = await getDb();
  const [u] = await db.select({ h: schema.adminUsers.passwordHash }).from(schema.adminUsers).where(eq(schema.adminUsers.id, userId));
  return !!u && (await bcrypt.compare(password, u.h));
}

/* ============================================================================ donations */

async function adjustCauseTotals(causeSlug: string, usd: number, sign: 1 | -1, countDonor = true) {
  const db = await getDb();
  const amount = Math.round(usd) * sign;
  await db
    .update(schema.causes)
    .set({
      totalRaised: sql`greatest(0, ${schema.causes.totalRaised} + ${amount})`,
      yearRaised: sql`greatest(0, ${schema.causes.yearRaised} + ${amount})`,
      donors: countDonor ? sql`greatest(0, ${schema.causes.donors} + ${sign})` : schema.causes.donors,
      updatedAt: new Date(),
    })
    .where(eq(schema.causes.slug, causeSlug));
  await db
    .update(schema.settings)
    .set({
      value: sql`jsonb_set(jsonb_set(${schema.settings.value}, '{totalDonated}', to_jsonb(greatest(0, coalesce((${schema.settings.value}->>'totalDonated')::numeric, 0) + ${amount}))), '{donors}', to_jsonb(greatest(0, coalesce((${schema.settings.value}->>'donors')::numeric, 0) + ${countDonor ? sign : 0})))`,
      updatedAt: new Date(),
    })
    .where(eq(schema.settings.key, "site_stats"));
}

function receiptRows(d: typeof schema.donations.$inferSelect, coinLabel: string): [string, string][] {
  return [
    ["Receipt for", d.reference],
    ["Donee organization", `${site.org.legalName} (dba ${site.name})`],
    ["EIN", site.org.ein],
    ["Date received", longDate(d.confirmedAt ?? d.createdAt)],
    ["Property donated", `${d.cryptoAmount ?? "—"} ${coinLabel}`],
    ["Transaction ID", d.txid],
    ["Designated cause", d.causeName],
    ["Value reported (USD)", d.confirmedUsd ? money2(d.confirmedUsd) : money2(d.amountUsd)],
  ];
}

async function sendReceipt(id: string) {
  const db = await getDb();
  const [d] = await db.select().from(schema.donations).where(eq(schema.donations.id, id));
  if (!d?.email || d.status !== "confirmed") return false;
  const [coin] = await db.select().from(schema.coins).where(eq(schema.coins.key, d.coinKey));
  const label = coin ? `${coin.ticker} (${coin.label})` : d.coinKey.toUpperCase();
  const rows = receiptRows(d, label);
  const statement =
    "No goods or services were provided in exchange for this contribution. Global Relief Group is a tax-exempt organization under Section 501(c)(3) of the Internal Revenue Code. Please keep this receipt for your tax records. For non-cash gifts over $5,000 you may need a qualified appraisal and IRS Form 8283.";
  const sent = await sendMail({
    to: d.email,
    subject: `Your official donation receipt (${d.reference})`,
    text: `Thank you for your donation.\n\n${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${statement}`,
    html: emailHtml("Official donation receipt", rows, "Thank you — your donation has been verified on the blockchain.", statement),
  });
  if (sent) await db.update(schema.donations).set({ receiptSentAt: new Date() }).where(eq(schema.donations.id, id));
  return sent;
}

const confirmSchema = z.object({
  id: z.string().uuid(),
  cryptoAmount: z.string().trim().min(1, "Enter the amount of crypto received.").max(60),
  confirmedUsd: z.coerce.number().min(0).max(100_000_000),
  adminNote: z.string().trim().max(2000).optional(),
  sendReceipt: z.string().optional(),
});

export async function confirmDonation(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const p = confirmSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return fail(p.error.issues[0].message);
  const db = await getDb();
  const [d] = await db.select().from(schema.donations).where(eq(schema.donations.id, p.data.id));
  if (!d) return fail("Donation not found.");
  if (d.status === "confirmed") return fail("This donation is already confirmed.");
  await db
    .update(schema.donations)
    .set({
      status: "confirmed",
      cryptoAmount: p.data.cryptoAmount,
      confirmedUsd: p.data.confirmedUsd.toFixed(2),
      adminNote: p.data.adminNote || d.adminNote,
      confirmedAt: new Date(),
    })
    .where(and(eq(schema.donations.id, d.id), eq(schema.donations.status, d.status)));
  await adjustCauseTotals(d.causeSlug, p.data.confirmedUsd, 1);
  updateTag(TAGS.causes);
  updateTag(TAGS.stats);
  let msg = "Donation confirmed and cause totals updated.";
  if (p.data.sendReceipt && d.email) msg += (await sendReceipt(d.id)) ? " Receipt emailed." : " Receipt email FAILED — check SMTP settings.";
  return { ok: true, message: msg };
}

export async function rejectDonation(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = String(form.get("id"));
  const note = String(form.get("adminNote") ?? "").trim().slice(0, 2000);
  const notify = form.get("notify") === "on";
  const db = await getDb();
  const [d] = await db.select().from(schema.donations).where(eq(schema.donations.id, id));
  if (!d) return fail("Donation not found.");
  if (d.status === "confirmed") await adjustCauseTotals(d.causeSlug, Number(d.confirmedUsd ?? 0), -1);
  await db.update(schema.donations).set({ status: "rejected", adminNote: note || d.adminNote, confirmedAt: null }).where(eq(schema.donations.id, id));
  updateTag(TAGS.causes);
  updateTag(TAGS.stats);
  if (notify && d.email) {
    await sendMail({
      to: d.email,
      subject: `About your donation ${d.reference}`,
      text: `We weren't able to verify the transaction you submitted for ${d.causeName} (reference ${d.reference}).${note ? `\n\nNote from our team: ${note}` : ""}\n\nPlease reply to this email or contact ${site.email} and we'll help sort it out.`,
      html: emailHtml(
        "We couldn’t verify your transaction",
        [["Reference", d.reference], ["Cause", d.causeName], ["TXID", d.txid]],
        "We weren’t able to verify the transaction you submitted.",
        `${note ? `Note from our team: ${note}. ` : ""}Please reply to this email or contact ${site.email} and we’ll help sort it out.`,
      ),
      replyTo: notifyAddress(),
    });
  }
  return { ok: true, message: "Donation marked as not verified." };
}

export async function reopenDonation(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = String(form.get("id"));
  const db = await getDb();
  const [d] = await db.select().from(schema.donations).where(eq(schema.donations.id, id));
  if (!d) return fail("Donation not found.");
  if (d.status === "confirmed") await adjustCauseTotals(d.causeSlug, Number(d.confirmedUsd ?? 0), -1);
  await db.update(schema.donations).set({ status: "pending", confirmedAt: null }).where(eq(schema.donations.id, id));
  updateTag(TAGS.causes);
  updateTag(TAGS.stats);
  return { ok: true, message: "Donation moved back to pending." };
}

export async function resendReceipt(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const ok = await sendReceipt(String(form.get("id")));
  return ok ? { ok: true, message: "Receipt emailed." } : fail("Could not send — the donation needs to be confirmed and have an email.");
}

export async function saveDonationNote(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const db = await getDb();
  await db
    .update(schema.donations)
    .set({ adminNote: String(form.get("adminNote") ?? "").slice(0, 2000), email: String(form.get("email") ?? "").trim() || null })
    .where(eq(schema.donations.id, String(form.get("id"))));
  return { ok: true, message: "Saved." };
}

/* ============================================================================ causes */

/** "## Heading" starts a section; blank lines separate paragraphs. */
function parseStory(text: string): CauseStorySection[] {
  const sections: CauseStorySection[] = [];
  let current: CauseStorySection | null = null;
  for (const block of text.replace(/\r/g, "").split(/\n\s*\n/)) {
    const lines = block.trim().split("\n");
    if (!lines[0]) continue;
    if (lines[0].startsWith("## ")) {
      current = { heading: lines[0].slice(3).trim(), paragraphs: [] };
      sections.push(current);
      const rest = lines.slice(1).join(" ").trim();
      if (rest) current.paragraphs.push(rest);
    } else {
      if (!current) {
        current = { heading: "About this cause", paragraphs: [] };
        sections.push(current);
      }
      current.paragraphs.push(lines.join(" ").trim());
    }
  }
  return sections.filter((s) => s.paragraphs.length);
}

const lines = (s: FormDataEntryValue | null) =>
  String(s ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

const causeSchema = z.object({
  originalSlug: z.string().optional(),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug may only contain a–z, 0–9 and hyphens.").max(120),
  name: z.string().trim().min(3).max(200),
  categorySlug: z.string().min(1, "Choose a category."),
  countrySlug: z.string().min(1, "Choose a country."),
  shortDesc: z.string().trim().min(10, "Add a short description.").max(600),
  verifiedOn: z.string().optional().transform((v) => v || null),
  totalRaised: z.coerce.number().int().min(0),
  donors: z.coerce.number().int().min(0),
  yearRaised: z.coerce.number().int().min(0),
  yearGoal: z.coerce.number().int().min(0),
  partnerName: z.string().trim().max(200).optional(),
  partnerCountry: z.string().trim().max(100).optional(),
  partnerSummary: z.string().trim().max(2000).optional(),
  published: z.string().optional(),
});

export async function saveCause(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const p = causeSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return fail(p.error.issues[0].message);
  const v = p.data;
  const details = lines(form.get("partnerDetails")).map((l) => {
    const i = l.indexOf(":");
    return i > 0 ? { label: l.slice(0, i).trim(), text: l.slice(i + 1).trim() } : { label: "Note", text: l };
  });
  const row = {
    slug: v.slug,
    name: v.name,
    categorySlug: v.categorySlug,
    countrySlug: v.countrySlug,
    shortDesc: v.shortDesc,
    story: parseStory(String(form.get("story") ?? "")),
    funds: lines(form.get("funds")),
    partner: v.partnerName
      ? {
          name: v.partnerName,
          country: v.partnerCountry ?? "",
          registrations: lines(form.get("partnerRegistrations")),
          summary: v.partnerSummary ?? "",
          details,
        }
      : null,
    verifiedOn: v.verifiedOn,
    totalRaised: v.totalRaised,
    donors: v.donors,
    yearRaised: v.yearRaised,
    yearGoal: v.yearGoal,
    published: v.published === "on",
    updatedAt: new Date(),
  };
  const db = await getDb();
  if (v.originalSlug) {
    if (v.originalSlug !== v.slug) {
      const [taken] = await db.select({ s: schema.causes.slug }).from(schema.causes).where(eq(schema.causes.slug, v.slug));
      if (taken) return fail("That slug is already used by another cause.");
      // Keep the old URL working.
      await db.insert(schema.causeAliases).values({ oldSlug: v.originalSlug, slug: v.slug }).onConflictDoUpdate({ target: schema.causeAliases.oldSlug, set: { slug: v.slug } });
    }
    await db.update(schema.causes).set(row).where(eq(schema.causes.slug, v.originalSlug));
  } else {
    const [taken] = await db.select({ s: schema.causes.slug }).from(schema.causes).where(eq(schema.causes.slug, v.slug));
    if (taken) return fail("That slug is already used by another cause.");
    await db.insert(schema.causes).values(row);
  }
  updateTag(TAGS.causes);
  updateTag(`cause:${v.slug}`);
  if (v.originalSlug && v.originalSlug !== v.slug) updateTag(`cause:${v.originalSlug}`);
  redirect(`/admin/causes/${v.slug}/?saved=1`);
}

/* ============================================================================ wallets */

// An address is only required while a coin is on (D-28). A coin that is off may keep or clear its address.
const coinSchema = z.object({
  key: z.string().min(1),
  address: z.string().trim().max(120),
  enabled: z.string().optional(),
  password: z.string().min(1, "Re-enter your password to change a wallet."),
});

export async function saveCoin(_prev: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const p = coinSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return fail(p.error.issues[0].message);
  if (!(await verifyPassword(admin.id, p.data.password))) return fail("Password is incorrect — wallet not changed.");
  const db = await getDb();
  const [before] = await db.select().from(schema.coins).where(eq(schema.coins.key, p.data.key));
  if (!before) return fail("Unknown coin.");
  const turnOn = p.data.enabled === "on";
  if (turnOn && !p.data.address) return fail(`Enter the ${before.label} wallet address to turn it on.`);
  if (p.data.address) {
    const problem = addressProblem(before, p.data.address);
    if (problem) return fail(problem);
  }
  if (!turnOn && before.enabled) {
    const [{ n }] = await db.select({ n: count() }).from(schema.coins).where(eq(schema.coins.enabled, true));
    if (n <= 1) return fail("At least one coin must stay on, or donors have nothing to give with.");
  }
  await db
    .update(schema.coins)
    .set({ address: p.data.address, enabled: turnOn, updatedAt: new Date() })
    .where(eq(schema.coins.key, p.data.key));
  updateTag(TAGS.coins);
  if (before.address !== p.data.address || before.enabled !== turnOn) {
    // Tamper alert: any wallet change is announced to the org inbox.
    await sendMail({
      to: notifyAddress(),
      subject: `[Security] ${before.label} wallet changed by ${admin.email}`,
      text: `The ${before.label} receiving wallet was changed in the dashboard.\n\nBy: ${admin.name} <${admin.email}>\nOld: ${before.address || "(none)"} (${before.enabled ? "enabled" : "disabled"})\nNew: ${p.data.address || "(none)"} (${turnOn ? "enabled" : "disabled"})\n\nIf you did not expect this, sign in and revert it immediately.`,
    });
  }
  return {
    ok: true,
    message: `${before.label} is now ${turnOn ? "on. Send a small test transfer to the address before announcing it" : "off. Donors can no longer pick it"}. A security notice was sent to ${notifyAddress()}.`,
  };
}

/* ============================================================================ inbox */

export async function setMessageStatus(form: FormData) {
  await requireAdmin();
  const status = z.enum(["new", "replied", "archived"]).parse(form.get("status"));
  const db = await getDb();
  await db.update(schema.messages).set({ status }).where(eq(schema.messages.id, String(form.get("id"))));
}

export async function setApplicationStatus(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const status = z.enum(["new", "reviewing", "approved", "declined"]).safeParse(form.get("status"));
  if (!status.success) return fail("Invalid status.");
  const db = await getDb();
  await db
    .update(schema.applications)
    .set({ status: status.data, adminNote: String(form.get("adminNote") ?? "").slice(0, 3000) || null })
    .where(eq(schema.applications.id, String(form.get("id"))));
  return { ok: true, message: "Application updated." };
}

/* ============================================================================ settings */

const statsSchema = z.object({
  totalDonated: z.coerce.number().int().min(0),
  donors: z.coerce.number().int().min(0),
  grants: z.coerce.number().int().min(0),
  sinceYear: z.coerce.number().int().min(1990).max(2100),
  foundedYear: z.coerce.number().int().min(1900).max(2100),
});

export async function saveStats(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const p = statsSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return fail(p.error.issues[0].message);
  const db = await getDb();
  const [row] = await db.select().from(schema.settings).where(eq(schema.settings.key, "site_stats"));
  const value = { ...((row?.value as object) ?? {}), ...p.data, updated: new Date().toISOString() };
  await db
    .insert(schema.settings)
    .values({ key: "site_stats", value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value, updatedAt: new Date() } });
  updateTag(TAGS.stats);
  return { ok: true, message: "Site statistics updated everywhere on the site." };
}

export async function changePassword(_prev: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  if (next.length < 12) return fail("Use at least 12 characters.");
  if (next !== String(form.get("confirm") ?? "")) return fail("The new passwords don’t match.");
  if (!(await verifyPassword(admin.id, current))) return fail("Current password is incorrect.");
  const db = await getDb();
  await db.update(schema.adminUsers).set({ passwordHash: await bcrypt.hash(next, 12) }).where(eq(schema.adminUsers.id, admin.id));
  return { ok: true, message: "Password changed." };
}

export async function addAdmin(_prev: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const p = z
    .object({
      name: z.string().trim().min(1).max(100),
      email: z.string().trim().toLowerCase().email(),
      password: z.string().min(12, "Temporary password must be at least 12 characters."),
      current: z.string().min(1, "Confirm with your own password."),
    })
    .safeParse(Object.fromEntries(form));
  if (!p.success) return fail(p.error.issues[0].message);
  if (!(await verifyPassword(admin.id, p.data.current))) return fail("Your password is incorrect.");
  const db = await getDb();
  const [exists] = await db.select({ id: schema.adminUsers.id }).from(schema.adminUsers).where(eq(schema.adminUsers.email, p.data.email));
  if (exists) return fail("A user with that email already exists.");
  await db.insert(schema.adminUsers).values({ name: p.data.name, email: p.data.email, passwordHash: await bcrypt.hash(p.data.password, 12) });
  await sendMail({
    to: notifyAddress(),
    subject: `[Security] New dashboard user ${p.data.email}`,
    text: `${admin.name} <${admin.email}> added a dashboard user: ${p.data.name} <${p.data.email}>.`,
  });
  return { ok: true, message: `${p.data.email} can now sign in. Ask them to change the temporary password.` };
}
