CREATE TYPE "public"."data_upload_status" AS ENUM('validated', 'expired', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."target_field_type" AS ENUM('boolean', 'date', 'decimal', 'email', 'reference', 'text');--> statement-breakpoint
CREATE TYPE "public"."target_object_status" AS ENUM('published', 'superseded');--> statement-breakpoint
CREATE TABLE "data_sources" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"name" varchar(180) NOT NULL,
	"format" varchar(20) NOT NULL,
	"is_synthetic" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "data_sources_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "data_sources_csv_only" CHECK ("data_sources"."format" = 'csv'),
	CONSTRAINT "data_sources_synthetic_only" CHECK ("data_sources"."is_synthetic" = true)
);
--> statement-breakpoint
CREATE TABLE "data_uploads" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"data_source_id" text NOT NULL,
	"original_filename" varchar(255) NOT NULL,
	"safe_filename" varchar(120) NOT NULL,
	"storage_key" varchar(160) NOT NULL,
	"mime_type" varchar(80) NOT NULL,
	"byte_size" integer NOT NULL,
	"row_count" integer NOT NULL,
	"column_count" integer NOT NULL,
	"checksum" varchar(80) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"synthetic_data_declared" boolean NOT NULL,
	"status" "data_upload_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "data_uploads_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "data_uploads_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "data_uploads_size_positive" CHECK ("data_uploads"."byte_size" > 0),
	CONSTRAINT "data_uploads_rows_positive" CHECK ("data_uploads"."row_count" > 0),
	CONSTRAINT "data_uploads_columns_positive" CHECK ("data_uploads"."column_count" > 0),
	CONSTRAINT "data_uploads_synthetic_declared" CHECK ("data_uploads"."synthetic_data_declared" = true),
	CONSTRAINT "data_uploads_checksum_sha256" CHECK ("data_uploads"."checksum" ~ '^sha256:[0-9a-f]{64}$'),
	CONSTRAINT "data_uploads_storage_key_opaque" CHECK (position('/' in "data_uploads"."storage_key") = 0 AND position('.' in "data_uploads"."storage_key") = 0 AND position(chr(92) in "data_uploads"."storage_key") = 0)
);
--> statement-breakpoint
CREATE TABLE "target_fields" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"target_object_id" text NOT NULL,
	"key" varchar(100) NOT NULL,
	"label" varchar(160) NOT NULL,
	"data_type" "target_field_type" NOT NULL,
	"required" boolean DEFAULT false NOT NULL,
	"reference_object_key" varchar(80),
	"sort_order" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "target_fields_object_key_unique" UNIQUE("target_object_id","key"),
	CONSTRAINT "target_fields_object_order_unique" UNIQUE("target_object_id","sort_order"),
	CONSTRAINT "target_fields_sort_positive" CHECK ("target_fields"."sort_order" > 0),
	CONSTRAINT "target_fields_reference_target" CHECK ("target_fields"."data_type" <> 'reference' OR "target_fields"."reference_object_key" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "target_objects" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"key" varchar(80) NOT NULL,
	"name" varchar(160) NOT NULL,
	"version_number" integer NOT NULL,
	"status" "target_object_status" NOT NULL,
	"published_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "target_objects_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "target_objects_project_key_version_unique" UNIQUE("project_id","key","version_number"),
	CONSTRAINT "target_objects_version_positive" CHECK ("target_objects"."version_number" > 0)
);
--> statement-breakpoint
ALTER TABLE "data_sources" ADD CONSTRAINT "data_sources_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_uploads" ADD CONSTRAINT "data_uploads_workspace_project_source_fk" FOREIGN KEY ("workspace_id","project_id","data_source_id") REFERENCES "public"."data_sources"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "target_fields" ADD CONSTRAINT "target_fields_workspace_project_object_fk" FOREIGN KEY ("workspace_id","project_id","target_object_id") REFERENCES "public"."target_objects"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "target_objects" ADD CONSTRAINT "target_objects_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "data_uploads_project_expiry_idx" ON "data_uploads" USING btree ("workspace_id","project_id","expires_at");--> statement-breakpoint
CREATE TRIGGER target_objects_canonical_read_only
	BEFORE UPDATE OR DELETE ON target_objects
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER target_fields_canonical_read_only
	BEFORE UPDATE OR DELETE ON target_fields
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER data_sources_canonical_read_only
	BEFORE UPDATE OR DELETE ON data_sources
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER data_uploads_canonical_read_only
	BEFORE UPDATE OR DELETE ON data_uploads
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
