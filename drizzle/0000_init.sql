CREATE TABLE "admin_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_name" text NOT NULL,
	"country" text NOT NULL,
	"registration" text,
	"website" text,
	"category" text,
	"contact_name" text NOT NULL,
	"email" text NOT NULL,
	"description" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"admin_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"short_desc" text DEFAULT '' NOT NULL,
	"icon" text DEFAULT '' NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cause_aliases" (
	"old_slug" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "causes" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"category_slug" text NOT NULL,
	"country_slug" text NOT NULL,
	"short_desc" text DEFAULT '' NOT NULL,
	"story" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"funds" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"partner" jsonb,
	"verified_on" date,
	"total_raised" integer DEFAULT 0 NOT NULL,
	"donors" integer DEFAULT 0 NOT NULL,
	"year_raised" integer DEFAULT 0 NOT NULL,
	"year_goal" integer DEFAULT 0 NOT NULL,
	"published" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "coins" (
	"key" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"ticker" text NOT NULL,
	"network" text NOT NULL,
	"network_full" text NOT NULL,
	"tx_format" text NOT NULL,
	"address" text NOT NULL,
	"explorer" text NOT NULL,
	"color" text DEFAULT '#888888' NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "countries" (
	"slug" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"region" text DEFAULT '' NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"guide_slug" text,
	"guide_title" text,
	"image" text,
	"distributed" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "donations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference" text NOT NULL,
	"cause_slug" text NOT NULL,
	"cause_name" text NOT NULL,
	"amount_usd" numeric(14, 2) NOT NULL,
	"amplify" boolean DEFAULT false NOT NULL,
	"frequency" text DEFAULT 'one_time' NOT NULL,
	"coin_key" text NOT NULL,
	"address" text NOT NULL,
	"txid" text NOT NULL,
	"email" text,
	"name" text,
	"message" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"crypto_amount" text,
	"confirmed_usd" numeric(14, 2),
	"admin_note" text,
	"receipt_sent_at" timestamp with time zone,
	"confirmed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "donations_reference_unique" UNIQUE("reference")
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"topic" text NOT NULL,
	"message" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"window_start" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscribers" (
	"email" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "causes" ADD CONSTRAINT "causes_category_slug_categories_slug_fk" FOREIGN KEY ("category_slug") REFERENCES "public"."categories"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "causes" ADD CONSTRAINT "causes_country_slug_countries_slug_fk" FOREIGN KEY ("country_slug") REFERENCES "public"."countries"("slug") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "causes_category_idx" ON "causes" USING btree ("category_slug");--> statement-breakpoint
CREATE INDEX "causes_country_idx" ON "causes" USING btree ("country_slug");--> statement-breakpoint
CREATE UNIQUE INDEX "donations_coin_txid_uq" ON "donations" USING btree ("coin_key","txid");--> statement-breakpoint
CREATE INDEX "donations_status_idx" ON "donations" USING btree ("status");--> statement-breakpoint
CREATE INDEX "donations_created_idx" ON "donations" USING btree ("created_at");