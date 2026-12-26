CREATE SCHEMA "azan";
--> statement-breakpoint
CREATE TABLE "azan"."account_codes" (
	"code_hash" text PRIMARY KEY NOT NULL,
	"listener_id" uuid NOT NULL,
	"redirect_uri" text NOT NULL,
	"code_challenge" text,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "azan"."account_grants" (
	"refresh_hash" text PRIMARY KEY NOT NULL,
	"listener_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "azan"."account_tokens" (
	"access_hash" text PRIMARY KEY NOT NULL,
	"refresh_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "azan"."alexa_links" (
	"listener_id" uuid PRIMARY KEY NOT NULL,
	"region" text NOT NULL,
	"access_token" text NOT NULL,
	"refresh_token" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "azan"."heartbeat" (
	"job" text PRIMARY KEY NOT NULL,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "azan"."listeners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_hash" text NOT NULL,
	"email" text NOT NULL,
	"locale" text NOT NULL,
	"city_name" text,
	"country" text,
	"latitude" double precision,
	"longitude" double precision,
	"time_zone" text,
	"prayers" text[] NOT NULL,
	"email_alerts" boolean NOT NULL,
	"consented_at" timestamp with time zone NOT NULL,
	"planned_until" timestamp with time zone,
	"planned_policy" integer,
	"plan_tried_at" timestamp with time zone,
	CONSTRAINT "listeners_account_hash_unique" UNIQUE("account_hash")
);
--> statement-breakpoint
CREATE TABLE "azan"."play_speakers" (
	"listener_id" uuid NOT NULL,
	"slot" text NOT NULL,
	"device_id" text NOT NULL,
	"opened_at" timestamp with time zone,
	"started_at" timestamp with time zone,
	CONSTRAINT "play_speakers_listener_id_slot_device_id_pk" PRIMARY KEY("listener_id","slot","device_id")
);
--> statement-breakpoint
CREATE TABLE "azan"."plays" (
	"listener_id" uuid NOT NULL,
	"slot" text NOT NULL,
	"kind" text NOT NULL,
	"prayer" text,
	"due_at" timestamp with time zone NOT NULL,
	"tripped_at" timestamp with time zone[] DEFAULT '{}' NOT NULL,
	"accepted_at" timestamp with time zone,
	"cleared_at" timestamp with time zone[] DEFAULT '{}' NOT NULL,
	"outcome" text,
	CONSTRAINT "plays_listener_id_slot_pk" PRIMARY KEY("listener_id","slot")
);
--> statement-breakpoint
CREATE TABLE "azan"."policies" (
	"version" serial PRIMARY KEY NOT NULL,
	"policy" jsonb NOT NULL,
	"published_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "azan"."recordings" (
	"kind" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"file_key" text NOT NULL,
	"published_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "azan"."speakers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listener_id" uuid NOT NULL,
	"device_id" text NOT NULL,
	"name" text,
	"first_seen_at" timestamp with time zone NOT NULL,
	"silent_since" timestamp with time zone,
	CONSTRAINT "speakers_device" UNIQUE("listener_id","device_id")
);
--> statement-breakpoint
ALTER TABLE "azan"."account_codes" ADD CONSTRAINT "account_codes_listener_id_listeners_id_fk" FOREIGN KEY ("listener_id") REFERENCES "azan"."listeners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "azan"."account_grants" ADD CONSTRAINT "account_grants_listener_id_listeners_id_fk" FOREIGN KEY ("listener_id") REFERENCES "azan"."listeners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "azan"."account_tokens" ADD CONSTRAINT "account_tokens_refresh_hash_account_grants_refresh_hash_fk" FOREIGN KEY ("refresh_hash") REFERENCES "azan"."account_grants"("refresh_hash") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "azan"."alexa_links" ADD CONSTRAINT "alexa_links_listener_id_listeners_id_fk" FOREIGN KEY ("listener_id") REFERENCES "azan"."listeners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "azan"."play_speakers" ADD CONSTRAINT "play_speakers_listener_id_slot_plays_listener_id_slot_fk" FOREIGN KEY ("listener_id","slot") REFERENCES "azan"."plays"("listener_id","slot") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "azan"."plays" ADD CONSTRAINT "plays_listener_id_listeners_id_fk" FOREIGN KEY ("listener_id") REFERENCES "azan"."listeners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "azan"."speakers" ADD CONSTRAINT "speakers_listener_id_listeners_id_fk" FOREIGN KEY ("listener_id") REFERENCES "azan"."listeners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_grants_listener" ON "azan"."account_grants" USING btree ("listener_id");--> statement-breakpoint
CREATE INDEX "account_tokens_grant" ON "azan"."account_tokens" USING btree ("refresh_hash");--> statement-breakpoint
CREATE INDEX "listeners_planned_until" ON "azan"."listeners" USING btree ("planned_until");--> statement-breakpoint
CREATE INDEX "listeners_email" ON "azan"."listeners" USING btree (lower("email"));--> statement-breakpoint
CREATE INDEX "plays_open" ON "azan"."plays" USING btree ("due_at") WHERE "azan"."plays"."outcome" is null;--> statement-breakpoint
CREATE INDEX "plays_by_listener" ON "azan"."plays" USING btree ("listener_id","due_at");--> statement-breakpoint
CREATE INDEX "plays_due_at" ON "azan"."plays" USING btree ("due_at");