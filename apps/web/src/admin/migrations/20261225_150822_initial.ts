import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE SCHEMA IF NOT EXISTS "admin";
  CREATE TYPE "admin"."enum_admins_role" AS ENUM('owner', 'editor');
  CREATE TYPE "admin"."enum_timing_countries_country" AS ENUM('AF', 'AX', 'AL', 'DZ', 'AS', 'AD', 'AO', 'AI', 'AQ', 'AG', 'AR', 'AM', 'AW', 'AU', 'AT', 'AZ', 'BS', 'BH', 'BD', 'BB', 'BY', 'BE', 'BZ', 'BJ', 'BM', 'BT', 'BO', 'BA', 'BW', 'BV', 'BR', 'IO', 'VG', 'BN', 'BG', 'BF', 'BI', 'KH', 'CM', 'CA', 'CV', 'BQ', 'KY', 'CF', 'TD', 'CL', 'CN', 'CX', 'CC', 'CO', 'KM', 'CG', 'CD', 'CK', 'CR', 'CI', 'HR', 'CU', 'CW', 'CY', 'CZ', 'DK', 'DJ', 'DM', 'DO', 'EC', 'EG', 'SV', 'GQ', 'ER', 'EE', 'SZ', 'ET', 'FK', 'FO', 'FJ', 'FI', 'FR', 'GF', 'PF', 'TF', 'GA', 'GM', 'GE', 'DE', 'GH', 'GI', 'GR', 'GL', 'GD', 'GP', 'GU', 'GT', 'GG', 'GN', 'GW', 'GY', 'HT', 'HM', 'HN', 'HK', 'HU', 'IS', 'IN', 'ID', 'IR', 'IQ', 'IE', 'IM', 'IL', 'IT', 'JM', 'JP', 'JE', 'JO', 'KZ', 'KE', 'KI', 'KW', 'KG', 'LA', 'LV', 'LB', 'LS', 'LR', 'LY', 'LI', 'LT', 'LU', 'MO', 'MG', 'MW', 'MY', 'MV', 'ML', 'MT', 'MH', 'MQ', 'MR', 'MU', 'YT', 'MX', 'FM', 'MD', 'MC', 'MN', 'ME', 'MS', 'MA', 'MZ', 'MM', 'NA', 'NR', 'NP', 'NL', 'NC', 'NZ', 'NI', 'NE', 'NG', 'NU', 'NF', 'KP', 'MK', 'MP', 'NO', 'OM', 'PK', 'PW', 'PS', 'PA', 'PG', 'PY', 'PE', 'PH', 'PN', 'PL', 'PT', 'PR', 'QA', 'RE', 'RO', 'RU', 'RW', 'WS', 'SM', 'ST', 'SA', 'SN', 'RS', 'SC', 'SL', 'SG', 'SX', 'SK', 'SI', 'SB', 'SO', 'ZA', 'GS', 'KR', 'SS', 'ES', 'LK', 'BL', 'SH', 'KN', 'LC', 'MF', 'PM', 'VC', 'SD', 'SR', 'SJ', 'SE', 'CH', 'SY', 'TW', 'TJ', 'TZ', 'TH', 'TL', 'TG', 'TK', 'TO', 'TT', 'TN', 'TR', 'TM', 'TC', 'TV', 'UM', 'VI', 'UG', 'UA', 'AE', 'GB', 'US', 'UY', 'UZ', 'VU', 'VA', 'VE', 'VN', 'WF', 'EH', 'YE', 'ZM', 'ZW');
  CREATE TYPE "admin"."enum_timing_countries_method" AS ENUM('muslim-world-league', 'egyptian', 'karachi', 'umm-al-qura', 'dubai', 'qatar', 'kuwait', 'moonsighting-committee', 'singapore', 'turkey', 'tehran', 'north-america');
  CREATE TYPE "admin"."enum_timing_countries_asr" AS ENUM('standard', 'hanafi');
  CREATE TYPE "admin"."enum_timing_countries_high_latitude" AS ENUM('seventh-of-the-night', 'middle-of-the-night', 'twilight-angle');
  CREATE TYPE "admin"."enum_timing_method" AS ENUM('muslim-world-league', 'egyptian', 'karachi', 'umm-al-qura', 'dubai', 'qatar', 'kuwait', 'moonsighting-committee', 'singapore', 'turkey', 'tehran', 'north-america');
  CREATE TYPE "admin"."enum_timing_asr" AS ENUM('standard', 'hanafi');
  CREATE TYPE "admin"."enum_timing_high_latitude" AS ENUM('seventh-of-the-night', 'middle-of-the-night', 'twilight-angle');
  CREATE TYPE "admin"."enum__timing_v_version_countries_country" AS ENUM('AF', 'AX', 'AL', 'DZ', 'AS', 'AD', 'AO', 'AI', 'AQ', 'AG', 'AR', 'AM', 'AW', 'AU', 'AT', 'AZ', 'BS', 'BH', 'BD', 'BB', 'BY', 'BE', 'BZ', 'BJ', 'BM', 'BT', 'BO', 'BA', 'BW', 'BV', 'BR', 'IO', 'VG', 'BN', 'BG', 'BF', 'BI', 'KH', 'CM', 'CA', 'CV', 'BQ', 'KY', 'CF', 'TD', 'CL', 'CN', 'CX', 'CC', 'CO', 'KM', 'CG', 'CD', 'CK', 'CR', 'CI', 'HR', 'CU', 'CW', 'CY', 'CZ', 'DK', 'DJ', 'DM', 'DO', 'EC', 'EG', 'SV', 'GQ', 'ER', 'EE', 'SZ', 'ET', 'FK', 'FO', 'FJ', 'FI', 'FR', 'GF', 'PF', 'TF', 'GA', 'GM', 'GE', 'DE', 'GH', 'GI', 'GR', 'GL', 'GD', 'GP', 'GU', 'GT', 'GG', 'GN', 'GW', 'GY', 'HT', 'HM', 'HN', 'HK', 'HU', 'IS', 'IN', 'ID', 'IR', 'IQ', 'IE', 'IM', 'IL', 'IT', 'JM', 'JP', 'JE', 'JO', 'KZ', 'KE', 'KI', 'KW', 'KG', 'LA', 'LV', 'LB', 'LS', 'LR', 'LY', 'LI', 'LT', 'LU', 'MO', 'MG', 'MW', 'MY', 'MV', 'ML', 'MT', 'MH', 'MQ', 'MR', 'MU', 'YT', 'MX', 'FM', 'MD', 'MC', 'MN', 'ME', 'MS', 'MA', 'MZ', 'MM', 'NA', 'NR', 'NP', 'NL', 'NC', 'NZ', 'NI', 'NE', 'NG', 'NU', 'NF', 'KP', 'MK', 'MP', 'NO', 'OM', 'PK', 'PW', 'PS', 'PA', 'PG', 'PY', 'PE', 'PH', 'PN', 'PL', 'PT', 'PR', 'QA', 'RE', 'RO', 'RU', 'RW', 'WS', 'SM', 'ST', 'SA', 'SN', 'RS', 'SC', 'SL', 'SG', 'SX', 'SK', 'SI', 'SB', 'SO', 'ZA', 'GS', 'KR', 'SS', 'ES', 'LK', 'BL', 'SH', 'KN', 'LC', 'MF', 'PM', 'VC', 'SD', 'SR', 'SJ', 'SE', 'CH', 'SY', 'TW', 'TJ', 'TZ', 'TH', 'TL', 'TG', 'TK', 'TO', 'TT', 'TN', 'TR', 'TM', 'TC', 'TV', 'UM', 'VI', 'UG', 'UA', 'AE', 'GB', 'US', 'UY', 'UZ', 'VU', 'VA', 'VE', 'VN', 'WF', 'EH', 'YE', 'ZM', 'ZW');
  CREATE TYPE "admin"."enum__timing_v_version_countries_method" AS ENUM('muslim-world-league', 'egyptian', 'karachi', 'umm-al-qura', 'dubai', 'qatar', 'kuwait', 'moonsighting-committee', 'singapore', 'turkey', 'tehran', 'north-america');
  CREATE TYPE "admin"."enum__timing_v_version_countries_asr" AS ENUM('standard', 'hanafi');
  CREATE TYPE "admin"."enum__timing_v_version_countries_high_latitude" AS ENUM('seventh-of-the-night', 'middle-of-the-night', 'twilight-angle');
  CREATE TYPE "admin"."enum__timing_v_version_method" AS ENUM('muslim-world-league', 'egyptian', 'karachi', 'umm-al-qura', 'dubai', 'qatar', 'kuwait', 'moonsighting-committee', 'singapore', 'turkey', 'tehran', 'north-america');
  CREATE TYPE "admin"."enum__timing_v_version_asr" AS ENUM('standard', 'hanafi');
  CREATE TYPE "admin"."enum__timing_v_version_high_latitude" AS ENUM('seventh-of-the-night', 'middle-of-the-night', 'twilight-angle');
  CREATE TABLE "admin"."recordings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"rights" varchar NOT NULL,
  	"length" varchar,
  	"changed_by" varchar,
  	"_objectkey" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "admin"."admins_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "admin"."admins" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"role" "admin"."enum_admins_role" DEFAULT 'editor' NOT NULL,
  	"totp_secret" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "admin"."totp_attempts" (
  	"id" varchar PRIMARY KEY NOT NULL,
  	"attempts" numeric DEFAULT 0 NOT NULL,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "admin"."payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "admin"."payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "admin"."payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"recordings_id" integer,
  	"admins_id" integer
  );
  
  CREATE TABLE "admin"."payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "admin"."payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"admins_id" integer
  );
  
  CREATE TABLE "admin"."payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "admin"."azan" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"standard_id" integer,
  	"fajr_id" integer,
  	"changed_by" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "admin"."_azan_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_standard_id" integer,
  	"version_fajr_id" integer,
  	"version_changed_by" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "admin"."timing_countries" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"country" "admin"."enum_timing_countries_country" NOT NULL,
  	"method" "admin"."enum_timing_countries_method" NOT NULL,
  	"asr" "admin"."enum_timing_countries_asr" DEFAULT 'standard' NOT NULL,
  	"high_latitude" "admin"."enum_timing_countries_high_latitude" DEFAULT 'seventh-of-the-night' NOT NULL,
  	"offsets_fajr" numeric DEFAULT 0,
  	"offsets_dhuhr" numeric DEFAULT 0,
  	"offsets_asr" numeric DEFAULT 0,
  	"offsets_maghrib" numeric DEFAULT 0,
  	"offsets_isha" numeric DEFAULT 0
  );
  
  CREATE TABLE "admin"."timing" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"method" "admin"."enum_timing_method" NOT NULL,
  	"asr" "admin"."enum_timing_asr" DEFAULT 'standard' NOT NULL,
  	"high_latitude" "admin"."enum_timing_high_latitude" DEFAULT 'seventh-of-the-night' NOT NULL,
  	"offsets_fajr" numeric DEFAULT 0,
  	"offsets_dhuhr" numeric DEFAULT 0,
  	"offsets_asr" numeric DEFAULT 0,
  	"offsets_maghrib" numeric DEFAULT 0,
  	"offsets_isha" numeric DEFAULT 0,
  	"changed_by" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "admin"."_timing_v_version_countries" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"country" "admin"."enum__timing_v_version_countries_country" NOT NULL,
  	"method" "admin"."enum__timing_v_version_countries_method" NOT NULL,
  	"asr" "admin"."enum__timing_v_version_countries_asr" DEFAULT 'standard' NOT NULL,
  	"high_latitude" "admin"."enum__timing_v_version_countries_high_latitude" DEFAULT 'seventh-of-the-night' NOT NULL,
  	"offsets_fajr" numeric DEFAULT 0,
  	"offsets_dhuhr" numeric DEFAULT 0,
  	"offsets_asr" numeric DEFAULT 0,
  	"offsets_maghrib" numeric DEFAULT 0,
  	"offsets_isha" numeric DEFAULT 0,
  	"_uuid" varchar
  );
  
  CREATE TABLE "admin"."_timing_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_method" "admin"."enum__timing_v_version_method" NOT NULL,
  	"version_asr" "admin"."enum__timing_v_version_asr" DEFAULT 'standard' NOT NULL,
  	"version_high_latitude" "admin"."enum__timing_v_version_high_latitude" DEFAULT 'seventh-of-the-night' NOT NULL,
  	"version_offsets_fajr" numeric DEFAULT 0,
  	"version_offsets_dhuhr" numeric DEFAULT 0,
  	"version_offsets_asr" numeric DEFAULT 0,
  	"version_offsets_maghrib" numeric DEFAULT 0,
  	"version_offsets_isha" numeric DEFAULT 0,
  	"version_changed_by" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "admin"."admins_sessions" ADD CONSTRAINT "admins_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "admin"."admins"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "admin"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "admin"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "admin"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_recordings_fk" FOREIGN KEY ("recordings_id") REFERENCES "admin"."recordings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "admin"."payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_admins_fk" FOREIGN KEY ("admins_id") REFERENCES "admin"."admins"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "admin"."payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "admin"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "admin"."payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_admins_fk" FOREIGN KEY ("admins_id") REFERENCES "admin"."admins"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "admin"."azan" ADD CONSTRAINT "azan_standard_id_recordings_id_fk" FOREIGN KEY ("standard_id") REFERENCES "admin"."recordings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "admin"."azan" ADD CONSTRAINT "azan_fajr_id_recordings_id_fk" FOREIGN KEY ("fajr_id") REFERENCES "admin"."recordings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "admin"."_azan_v" ADD CONSTRAINT "_azan_v_version_standard_id_recordings_id_fk" FOREIGN KEY ("version_standard_id") REFERENCES "admin"."recordings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "admin"."_azan_v" ADD CONSTRAINT "_azan_v_version_fajr_id_recordings_id_fk" FOREIGN KEY ("version_fajr_id") REFERENCES "admin"."recordings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "admin"."timing_countries" ADD CONSTRAINT "timing_countries_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "admin"."timing"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "admin"."_timing_v_version_countries" ADD CONSTRAINT "_timing_v_version_countries_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "admin"."_timing_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "recordings_updated_at_idx" ON "admin"."recordings" USING btree ("updated_at");
  CREATE INDEX "recordings_created_at_idx" ON "admin"."recordings" USING btree ("created_at");
  CREATE UNIQUE INDEX "recordings_filename_idx" ON "admin"."recordings" USING btree ("filename");
  CREATE INDEX "admins_sessions_order_idx" ON "admin"."admins_sessions" USING btree ("_order");
  CREATE INDEX "admins_sessions_parent_id_idx" ON "admin"."admins_sessions" USING btree ("_parent_id");
  CREATE INDEX "admins_updated_at_idx" ON "admin"."admins" USING btree ("updated_at");
  CREATE INDEX "admins_created_at_idx" ON "admin"."admins" USING btree ("created_at");
  CREATE UNIQUE INDEX "admins_email_idx" ON "admin"."admins" USING btree ("email");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "admin"."payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "admin"."payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "admin"."payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "admin"."payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "admin"."payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "admin"."payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "admin"."payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_recordings_id_idx" ON "admin"."payload_locked_documents_rels" USING btree ("recordings_id");
  CREATE INDEX "payload_locked_documents_rels_admins_id_idx" ON "admin"."payload_locked_documents_rels" USING btree ("admins_id");
  CREATE INDEX "payload_preferences_key_idx" ON "admin"."payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "admin"."payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "admin"."payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "admin"."payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "admin"."payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "admin"."payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_admins_id_idx" ON "admin"."payload_preferences_rels" USING btree ("admins_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "admin"."payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "admin"."payload_migrations" USING btree ("created_at");
  CREATE INDEX "azan_standard_idx" ON "admin"."azan" USING btree ("standard_id");
  CREATE INDEX "azan_fajr_idx" ON "admin"."azan" USING btree ("fajr_id");
  CREATE INDEX "_azan_v_version_version_standard_idx" ON "admin"."_azan_v" USING btree ("version_standard_id");
  CREATE INDEX "_azan_v_version_version_fajr_idx" ON "admin"."_azan_v" USING btree ("version_fajr_id");
  CREATE INDEX "_azan_v_created_at_idx" ON "admin"."_azan_v" USING btree ("created_at");
  CREATE INDEX "_azan_v_updated_at_idx" ON "admin"."_azan_v" USING btree ("updated_at");
  CREATE INDEX "timing_countries_order_idx" ON "admin"."timing_countries" USING btree ("_order");
  CREATE INDEX "timing_countries_parent_id_idx" ON "admin"."timing_countries" USING btree ("_parent_id");
  CREATE INDEX "_timing_v_version_countries_order_idx" ON "admin"."_timing_v_version_countries" USING btree ("_order");
  CREATE INDEX "_timing_v_version_countries_parent_id_idx" ON "admin"."_timing_v_version_countries" USING btree ("_parent_id");
  CREATE INDEX "_timing_v_created_at_idx" ON "admin"."_timing_v" USING btree ("created_at");
  CREATE INDEX "_timing_v_updated_at_idx" ON "admin"."_timing_v" USING btree ("updated_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "admin"."recordings" CASCADE;
  DROP TABLE "admin"."admins_sessions" CASCADE;
  DROP TABLE "admin"."admins" CASCADE;
  DROP TABLE "admin"."totp_attempts" CASCADE;
  DROP TABLE "admin"."payload_kv" CASCADE;
  DROP TABLE "admin"."payload_locked_documents" CASCADE;
  DROP TABLE "admin"."payload_locked_documents_rels" CASCADE;
  DROP TABLE "admin"."payload_preferences" CASCADE;
  DROP TABLE "admin"."payload_preferences_rels" CASCADE;
  DROP TABLE "admin"."payload_migrations" CASCADE;
  DROP TABLE "admin"."azan" CASCADE;
  DROP TABLE "admin"."_azan_v" CASCADE;
  DROP TABLE "admin"."timing_countries" CASCADE;
  DROP TABLE "admin"."timing" CASCADE;
  DROP TABLE "admin"."_timing_v_version_countries" CASCADE;
  DROP TABLE "admin"."_timing_v" CASCADE;
  DROP TYPE "admin"."enum_admins_role";
  DROP TYPE "admin"."enum_timing_countries_country";
  DROP TYPE "admin"."enum_timing_countries_method";
  DROP TYPE "admin"."enum_timing_countries_asr";
  DROP TYPE "admin"."enum_timing_countries_high_latitude";
  DROP TYPE "admin"."enum_timing_method";
  DROP TYPE "admin"."enum_timing_asr";
  DROP TYPE "admin"."enum_timing_high_latitude";
  DROP TYPE "admin"."enum__timing_v_version_countries_country";
  DROP TYPE "admin"."enum__timing_v_version_countries_method";
  DROP TYPE "admin"."enum__timing_v_version_countries_asr";
  DROP TYPE "admin"."enum__timing_v_version_countries_high_latitude";
  DROP TYPE "admin"."enum__timing_v_version_method";
  DROP TYPE "admin"."enum__timing_v_version_asr";
  DROP TYPE "admin"."enum__timing_v_version_high_latitude";`)
}
