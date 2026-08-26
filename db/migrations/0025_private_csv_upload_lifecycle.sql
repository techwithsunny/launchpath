CREATE TYPE "public"."data_upload_status_v2" AS ENUM('pending','validated','delete-pending','deleted','expired','rejected','cleanup-failed');--> statement-breakpoint
CREATE TYPE "public"."data_upload_cleanup_outcome" AS ENUM('user-deleted', 'expired', 'rejected', 'compensated');--> statement-breakpoint
ALTER TABLE "data_uploads" ALTER COLUMN "status" TYPE "public"."data_upload_status_v2" USING "status"::text::"public"."data_upload_status_v2";--> statement-breakpoint
DROP TYPE "public"."data_upload_status";--> statement-breakpoint
ALTER TYPE "public"."data_upload_status_v2" RENAME TO "data_upload_status";--> statement-breakpoint
ALTER TABLE "data_uploads" DROP CONSTRAINT "data_uploads_rows_positive";--> statement-breakpoint
ALTER TABLE "data_uploads" DROP CONSTRAINT "data_uploads_columns_positive";--> statement-breakpoint
ALTER TABLE "data_uploads" DROP CONSTRAINT "data_uploads_checksum_sha256";--> statement-breakpoint
ALTER TABLE "data_uploads" DROP CONSTRAINT "data_uploads_storage_key_opaque";--> statement-breakpoint
ALTER TABLE "data_uploads" ALTER COLUMN "safe_filename" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "data_uploads" ALTER COLUMN "storage_key" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "data_uploads" ALTER COLUMN "mime_type" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "data_uploads" ALTER COLUMN "row_count" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "data_uploads" ALTER COLUMN "column_count" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "data_uploads" ALTER COLUMN "checksum" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "data_uploads" ALTER COLUMN "status" SET DEFAULT 'pending';--> statement-breakpoint
ALTER TABLE "data_uploads" ADD COLUMN "created_by_user_id" text;--> statement-breakpoint
ALTER TABLE "data_uploads" ADD COLUMN "processing_authority_declared" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "data_uploads" ADD COLUMN "lifecycle_outcome" varchar(80) DEFAULT 'pre-wp10-synthetic-fixture' NOT NULL;--> statement-breakpoint
ALTER TABLE "data_uploads" ADD COLUMN "grant_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "data_uploads" ADD COLUMN "validation_claim_id" text;--> statement-breakpoint
ALTER TABLE "data_uploads" ADD COLUMN "validation_lease_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "data_uploads" ADD COLUMN "cleanup_outcome" "data_upload_cleanup_outcome";--> statement-breakpoint
ALTER TABLE "data_uploads" ADD COLUMN "cleanup_not_before" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "data_uploads" ADD COLUMN "validated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "data_uploads" ADD COLUMN "delete_requested_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "data_uploads" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "data_uploads" ADD COLUMN "last_cleanup_attempt_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "data_uploads" ADD COLUMN "cleanup_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "data_uploads" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "data_uploads" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "data_uploads" ALTER COLUMN "processing_authority_declared" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "data_uploads" ALTER COLUMN "lifecycle_outcome" SET DEFAULT 'reserved';--> statement-breakpoint
ALTER TABLE "data_uploads" ADD CONSTRAINT "data_uploads_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "data_uploads_identity_rate_idx" ON "data_uploads" USING btree ("created_by_user_id","created_at");--> statement-breakpoint
CREATE INDEX "data_uploads_workspace_rate_idx" ON "data_uploads" USING btree ("workspace_id","created_at");--> statement-breakpoint
CREATE INDEX "data_uploads_cleanup_queue_idx" ON "data_uploads" USING btree ("status","cleanup_not_before","last_cleanup_attempt_at");--> statement-breakpoint
ALTER TABLE "data_uploads" DROP COLUMN "original_filename";--> statement-breakpoint
ALTER TABLE "data_uploads" ADD CONSTRAINT "data_uploads_authority_declared" CHECK ("data_uploads"."processing_authority_declared" = true);--> statement-breakpoint
ALTER TABLE "data_uploads" ADD CONSTRAINT "data_uploads_cleanup_attempts_nonnegative" CHECK ("data_uploads"."cleanup_attempts" >= 0);--> statement-breakpoint
ALTER TABLE "data_uploads" ADD CONSTRAINT "data_uploads_version_positive" CHECK ("data_uploads"."version" > 0);--> statement-breakpoint
ALTER TABLE "data_uploads" ADD CONSTRAINT "data_uploads_hosted_grant_expiry" CHECK ("data_uploads"."created_by_user_id" is null or "data_uploads"."grant_expires_at" is not null);--> statement-breakpoint
ALTER TABLE "data_uploads" ADD CONSTRAINT "data_uploads_cleanup_metadata" CHECK ("data_uploads"."status" not in ('delete-pending', 'cleanup-failed') or ("data_uploads"."cleanup_outcome" is not null and "data_uploads"."cleanup_not_before" is not null));--> statement-breakpoint
ALTER TABLE "data_uploads" ADD CONSTRAINT "data_uploads_validation_lease_pair" CHECK ((("data_uploads"."validation_claim_id" is null) = ("data_uploads"."validation_lease_expires_at" is null)) and ("data_uploads"."validation_claim_id" is null or "data_uploads"."status" = 'pending'));--> statement-breakpoint
ALTER TABLE "data_uploads" ADD CONSTRAINT "data_uploads_rows_positive" CHECK ("data_uploads"."row_count" is null or "data_uploads"."row_count" > 0);--> statement-breakpoint
ALTER TABLE "data_uploads" ADD CONSTRAINT "data_uploads_columns_positive" CHECK ("data_uploads"."column_count" is null or "data_uploads"."column_count" > 0);--> statement-breakpoint
ALTER TABLE "data_uploads" ADD CONSTRAINT "data_uploads_checksum_sha256" CHECK ("data_uploads"."checksum" is null or "data_uploads"."checksum" ~ '^sha256:[0-9a-f]{64}$');--> statement-breakpoint
ALTER TABLE "data_uploads" ADD CONSTRAINT "data_uploads_storage_key_opaque" CHECK ("data_uploads"."storage_key" is null or "data_uploads"."storage_key" ~ '^(upl_[0-9a-f]{32}|stored_object_[0-9a-f]{16})$');
