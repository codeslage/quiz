CREATE TABLE "hero_contact_shares" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contact_id" uuid NOT NULL,
	"recipient" text NOT NULL,
	"shared_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revocation_notified_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "hero_contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" uuid NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"wishes" text[] NOT NULL,
	"roles" text[] DEFAULT '{}' NOT NULL,
	"consent_share" boolean DEFAULT false NOT NULL,
	"share_revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_contact_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hero_content_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"content" jsonb NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hero_content_versions_customer_number" UNIQUE("customer_id","number")
);
--> statement-breakpoint
CREATE TABLE "hero_customers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"label" text NOT NULL,
	"engagement_ends_on" date NOT NULL,
	"draft" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hero_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" uuid NOT NULL,
	"content_version_id" uuid NOT NULL,
	"label" text NOT NULL,
	"play_code" text NOT NULL,
	"closed_at" timestamp with time zone,
	"release_blocked" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hero_groups_play_code_unique" UNIQUE("play_code")
);
--> statement-breakpoint
CREATE TABLE "hero_reports" (
	"group_id" uuid PRIMARY KEY NOT NULL,
	"content" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	"released_at" timestamp with time zone,
	"token_hash" text,
	CONSTRAINT "hero_reports_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "hero_tallies" (
	"group_id" uuid NOT NULL,
	"role" text NOT NULL,
	"dimension" text NOT NULL,
	"level" integer NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "hero_tallies_group_id_role_dimension_level_pk" PRIMARY KEY("group_id","role","dimension","level"),
	CONSTRAINT "hero_tallies_level" CHECK ("hero_tallies"."level" between 0 and 3)
);
--> statement-breakpoint
CREATE TABLE "hero_totals" (
	"group_id" uuid PRIMARY KEY NOT NULL,
	"first_plays" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "hero_contact_shares" ADD CONSTRAINT "hero_contact_shares_contact_id_hero_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."hero_contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hero_contacts" ADD CONSTRAINT "hero_contacts_customer_id_hero_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."hero_customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hero_content_versions" ADD CONSTRAINT "hero_content_versions_customer_id_hero_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."hero_customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hero_groups" ADD CONSTRAINT "hero_groups_customer_id_hero_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."hero_customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hero_groups" ADD CONSTRAINT "hero_groups_content_version_id_hero_content_versions_id_fk" FOREIGN KEY ("content_version_id") REFERENCES "public"."hero_content_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hero_reports" ADD CONSTRAINT "hero_reports_group_id_hero_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."hero_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hero_tallies" ADD CONSTRAINT "hero_tallies_group_id_hero_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."hero_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hero_totals" ADD CONSTRAINT "hero_totals_group_id_hero_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."hero_groups"("id") ON DELETE cascade ON UPDATE no action;