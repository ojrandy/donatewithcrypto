CREATE TABLE "donation_proofs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"donation_id" uuid NOT NULL,
	"mime" text NOT NULL,
	"size" integer NOT NULL,
	"sha256" text NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "donation_proofs" ADD CONSTRAINT "donation_proofs_donation_id_donations_id_fk" FOREIGN KEY ("donation_id") REFERENCES "public"."donations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "donation_proofs_donation_idx" ON "donation_proofs" USING btree ("donation_id");--> statement-breakpoint
CREATE INDEX "donation_proofs_sha_idx" ON "donation_proofs" USING btree ("sha256");