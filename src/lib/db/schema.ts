import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  numeric,
  uuid,
  uniqueIndex,
  index,
  date,
  customType,
} from "drizzle-orm/pg-core";

/* ---------------------------------------------------------------- content */

export const categories = pgTable("categories", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  shortDesc: text("short_desc").notNull().default(""),
  icon: text("icon").notNull().default(""), // inner SVG markup, 24x24 stroke icon
  sort: integer("sort").notNull().default(0),
});

export const countries = pgTable("countries", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  region: text("region").notNull().default(""),
  summary: text("summary").notNull().default(""),
  guideSlug: text("guide_slug"), // slug of the country guide post, if any
  guideTitle: text("guide_title"),
  image: text("image"),
  distributed: integer("distributed").notNull().default(0), // USD distributed since 2021
});

export type CauseStorySection = { heading: string; paragraphs: string[] };
export type CausePartner = {
  name: string;
  country: string;
  registrations: string[];
  summary: string;
  details: { label: string; text: string }[];
};

export const causes = pgTable(
  "causes",
  {
    slug: text("slug").primaryKey(),
    name: text("name").notNull(),
    categorySlug: text("category_slug").notNull().references(() => categories.slug),
    countrySlug: text("country_slug").notNull().references(() => countries.slug),
    shortDesc: text("short_desc").notNull().default(""),
    story: jsonb("story").$type<CauseStorySection[]>().notNull().default([]),
    funds: jsonb("funds").$type<string[]>().notNull().default([]),
    partner: jsonb("partner").$type<CausePartner>(),
    verifiedOn: date("verified_on"),
    totalRaised: integer("total_raised").notNull().default(0),
    donors: integer("donors").notNull().default(0),
    yearRaised: integer("year_raised").notNull().default(0),
    yearGoal: integer("year_goal").notNull().default(0),
    published: boolean("published").notNull().default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("causes_category_idx").on(t.categorySlug), index("causes_country_idx").on(t.countrySlug)],
);

/** Old cause slugs that must keep working (301 to the current slug). */
export const causeAliases = pgTable("cause_aliases", {
  oldSlug: text("old_slug").primaryKey(),
  slug: text("slug").notNull(),
});

/* ---------------------------------------------------------------- payments */

export const coins = pgTable("coins", {
  key: text("key").primaryKey(), // btc, eth, usdt…
  label: text("label").notNull(),
  ticker: text("ticker").notNull(),
  network: text("network").notNull(),
  networkFull: text("network_full").notNull(),
  txFormat: text("tx_format").notNull(), // hex | evm | tron | sol
  address: text("address").notNull(),
  explorer: text("explorer").notNull(), // tx URL prefix
  color: text("color").notNull().default("#888888"),
  sort: integer("sort").notNull().default(0),
  enabled: boolean("enabled").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const donationStatus = ["pending", "confirmed", "rejected"] as const;
export type DonationStatus = (typeof donationStatus)[number];

export const donations = pgTable(
  "donations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reference: text("reference").notNull().unique(), // DC-XXXXXXX, shown to donor
    causeSlug: text("cause_slug").notNull(),
    causeName: text("cause_name").notNull(), // snapshot
    amountUsd: numeric("amount_usd", { precision: 14, scale: 2 }).notNull(),
    amplify: boolean("amplify").notNull().default(false),
    frequency: text("frequency").notNull().default("one_time"), // one_time | monthly
    coinKey: text("coin_key").notNull(),
    address: text("address").notNull(), // snapshot of wallet shown to donor
    txid: text("txid").notNull(),
    email: text("email"),
    name: text("name"),
    message: text("message"),
    status: text("status").$type<DonationStatus>().notNull().default("pending"),
    cryptoAmount: text("crypto_amount"), // quantity received, entered on confirmation
    confirmedUsd: numeric("confirmed_usd", { precision: 14, scale: 2 }),
    adminNote: text("admin_note"),
    receiptSentAt: timestamp("receipt_sent_at", { withTimezone: true }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("donations_coin_txid_uq").on(t.coinKey, t.txid),
    index("donations_status_idx").on(t.status),
    index("donations_created_idx").on(t.createdAt),
  ],
);

/**
 * Screenshots donors send after donating, for staff to check against the chain (D-27). Stored in the
 * database so they work on any host and never sit in a public folder; only the admin route serves them.
 */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

export const donationProofs = pgTable(
  "donation_proofs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    donationId: uuid("donation_id")
      .notNull()
      .references(() => donations.id, { onDelete: "cascade" }),
    mime: text("mime").notNull(), // from the file's first bytes, never the browser's claim
    size: integer("size").notNull(),
    sha256: text("sha256").notNull(), // lets staff spot one image sent for two donations
    data: bytea("data").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("donation_proofs_donation_idx").on(t.donationId), index("donation_proofs_sha_idx").on(t.sha256)],
);

/* ---------------------------------------------------------------- inbox */

export const applications = pgTable("applications", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgName: text("org_name").notNull(),
  country: text("country").notNull(),
  registration: text("registration"),
  website: text("website"),
  category: text("category"),
  contactName: text("contact_name").notNull(),
  email: text("email").notNull(),
  description: text("description").notNull(),
  status: text("status").notNull().default("new"), // new | reviewing | approved | declined
  adminNote: text("admin_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  topic: text("topic").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("new"), // new | replied | archived
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const subscribers = pgTable("subscribers", {
  email: text("email").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ---------------------------------------------------------------- admin */

/** Single source of truth for headline numbers shown across the site. */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const adminUsers = pgTable("admin_users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Simple fixed-window rate limiting for public forms (no external service). */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
});
