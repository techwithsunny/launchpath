CREATE TYPE "public"."target_object_status_next" AS ENUM('draft', 'published', 'superseded');--> statement-breakpoint
ALTER TABLE "target_objects" ALTER COLUMN "status" TYPE "public"."target_object_status_next" USING "status"::text::"public"."target_object_status_next";--> statement-breakpoint
DROP TYPE "public"."target_object_status";--> statement-breakpoint
ALTER TYPE "public"."target_object_status_next" RENAME TO "target_object_status";--> statement-breakpoint
ALTER TABLE "target_objects" ALTER COLUMN "published_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "mapping_sets" ADD COLUMN "data_upload_id" text;--> statement-breakpoint
ALTER TABLE "mapping_sets" ADD COLUMN "upload_checksum" varchar(80);--> statement-breakpoint
ALTER TABLE "mapping_sets" ADD COLUMN "name" varchar(160) DEFAULT 'Mapping set' NOT NULL;--> statement-breakpoint
ALTER TABLE "mapping_sets" ADD COLUMN "published_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "mapping_sets" ADD COLUMN "superseded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "mapping_sets" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "mapping_sets" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "target_objects" ADD COLUMN "superseded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "target_objects" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "target_objects" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "mapping_sets" DISABLE TRIGGER "mapping_sets_canonical_read_only";--> statement-breakpoint
ALTER TABLE "target_objects" DISABLE TRIGGER "target_objects_canonical_read_only";--> statement-breakpoint
UPDATE "mapping_sets"
SET "published_at" = "created_at"
WHERE "status" IN ('published', 'superseded') AND "published_at" IS NULL;--> statement-breakpoint
UPDATE "target_objects"
SET "superseded_at" = COALESCE("published_at", "created_at")
WHERE "status" = 'superseded' AND "superseded_at" IS NULL;--> statement-breakpoint
UPDATE "mapping_sets"
SET "superseded_at" = COALESCE("published_at", "created_at")
WHERE "status" = 'superseded' AND "superseded_at" IS NULL;--> statement-breakpoint
ALTER TABLE "mapping_sets" ENABLE TRIGGER "mapping_sets_canonical_read_only";--> statement-breakpoint
ALTER TABLE "target_objects" ENABLE TRIGGER "target_objects_canonical_read_only";--> statement-breakpoint
ALTER TABLE "mapping_sets" ADD CONSTRAINT "mapping_sets_workspace_project_upload_fk" FOREIGN KEY ("workspace_id","project_id","data_upload_id") REFERENCES "public"."data_uploads"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "mapping_sets_one_published_upload_idx" ON "mapping_sets" USING btree ("workspace_id","project_id","target_object_id","data_upload_id") WHERE "mapping_sets"."status" = 'published';--> statement-breakpoint
CREATE UNIQUE INDEX "target_objects_one_published_key_idx" ON "target_objects" USING btree ("workspace_id","project_id","key") WHERE "target_objects"."status" = 'published';--> statement-breakpoint
ALTER TABLE "mapping_sets" ADD CONSTRAINT "mapping_sets_record_version_positive" CHECK ("mapping_sets"."version" > 0);--> statement-breakpoint
ALTER TABLE "mapping_sets" ADD CONSTRAINT "mapping_sets_upload_lineage_pair" CHECK (("mapping_sets"."data_upload_id" is null) = ("mapping_sets"."upload_checksum" is null));--> statement-breakpoint
ALTER TABLE "mapping_sets" ADD CONSTRAINT "mapping_sets_upload_checksum_sha256" CHECK ("mapping_sets"."upload_checksum" is null or "mapping_sets"."upload_checksum" ~ '^sha256:[0-9a-f]{64}$');--> statement-breakpoint
ALTER TABLE "mapping_sets" ADD CONSTRAINT "mapping_sets_lifecycle_timestamps" CHECK (("mapping_sets"."status" = 'draft' and "mapping_sets"."published_at" is null and "mapping_sets"."superseded_at" is null) or ("mapping_sets"."status" = 'published' and "mapping_sets"."published_at" is not null and "mapping_sets"."superseded_at" is null) or ("mapping_sets"."status" = 'superseded' and "mapping_sets"."published_at" is not null and "mapping_sets"."superseded_at" is not null));--> statement-breakpoint
ALTER TABLE "target_objects" ADD CONSTRAINT "target_objects_record_version_positive" CHECK ("target_objects"."version" > 0);--> statement-breakpoint
ALTER TABLE "target_objects" ADD CONSTRAINT "target_objects_lifecycle_timestamps" CHECK (("target_objects"."status" = 'draft' and "target_objects"."published_at" is null and "target_objects"."superseded_at" is null) or ("target_objects"."status" = 'published' and "target_objects"."published_at" is not null and "target_objects"."superseded_at" is null) or ("target_objects"."status" = 'superseded' and "target_objects"."published_at" is not null and "target_objects"."superseded_at" is not null));--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_target_schema_immutability()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	IF TG_OP = 'DELETE' THEN
		IF OLD.status = 'draft' THEN RETURN OLD; END IF;
		RAISE EXCEPTION 'published target schema versions are immutable';
	END IF;
	IF NEW.id IS DISTINCT FROM OLD.id
		OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id
		OR NEW.project_id IS DISTINCT FROM OLD.project_id
		OR NEW.key IS DISTINCT FROM OLD.key
		OR NEW.version_number IS DISTINCT FROM OLD.version_number
		OR NEW.created_at IS DISTINCT FROM OLD.created_at
	THEN
		RAISE EXCEPTION 'target schema provenance is immutable';
	END IF;
	IF OLD.status = 'draft' AND NEW.status = 'draft'
		AND NEW.published_at IS NULL AND NEW.superseded_at IS NULL
		AND NEW.version = OLD.version + 1
	THEN RETURN NEW; END IF;
	IF OLD.status = 'draft' AND NEW.status = 'published'
		AND NEW.name IS NOT DISTINCT FROM OLD.name
		AND NEW.published_at IS NOT NULL AND NEW.superseded_at IS NULL
		AND NEW.version = OLD.version + 1
	THEN RETURN NEW; END IF;
	IF OLD.status = 'published' AND NEW.status = 'superseded'
		AND NEW.name IS NOT DISTINCT FROM OLD.name
		AND NEW.published_at IS NOT DISTINCT FROM OLD.published_at
		AND NEW.superseded_at IS NOT NULL
		AND NEW.version = OLD.version
	THEN RETURN NEW; END IF;
	RAISE EXCEPTION 'target schema lifecycle transition is not allowed';
END;
$$;--> statement-breakpoint
CREATE TRIGGER target_objects_published_immutable
	BEFORE UPDATE OR DELETE ON target_objects
	FOR EACH ROW EXECUTE FUNCTION enforce_target_schema_immutability();--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_target_field_immutability()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
	old_status target_object_status;
	new_status target_object_status;
	new_canonical boolean := false;
BEGIN
	IF TG_OP IN ('UPDATE', 'DELETE') THEN
		SELECT status INTO old_status FROM target_objects WHERE id = OLD.target_object_id;
	END IF;
	IF TG_OP IN ('INSERT', 'UPDATE') THEN
		SELECT target_objects.status, implementation_projects.is_canonical_seed
		INTO new_status, new_canonical
		FROM target_objects
		JOIN implementation_projects
			ON implementation_projects.workspace_id = target_objects.workspace_id
			AND implementation_projects.id = target_objects.project_id
		WHERE target_objects.id = NEW.target_object_id;
	END IF;
	IF TG_OP = 'INSERT' THEN
		IF new_status = 'draft' OR new_canonical THEN RETURN NEW; END IF;
	ELSIF TG_OP = 'DELETE' THEN
		IF old_status = 'draft' THEN RETURN OLD; END IF;
	ELSIF old_status = 'draft' AND new_status = 'draft'
		AND NEW.id IS NOT DISTINCT FROM OLD.id
		AND NEW.workspace_id IS NOT DISTINCT FROM OLD.workspace_id
		AND NEW.project_id IS NOT DISTINCT FROM OLD.project_id
		AND NEW.target_object_id IS NOT DISTINCT FROM OLD.target_object_id
		AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
	THEN RETURN NEW;
	END IF;
	RAISE EXCEPTION 'published target schema fields are immutable';
END;
$$;--> statement-breakpoint
CREATE TRIGGER target_fields_published_immutable
	BEFORE INSERT OR UPDATE OR DELETE ON target_fields
	FOR EACH ROW EXECUTE FUNCTION enforce_target_field_immutability();--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_mapping_set_immutability()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	IF TG_OP = 'DELETE' THEN
		IF OLD.status = 'draft' THEN RETURN OLD; END IF;
		RAISE EXCEPTION 'published mapping-set versions are immutable';
	END IF;
	IF NEW.id IS DISTINCT FROM OLD.id
		OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id
		OR NEW.project_id IS DISTINCT FROM OLD.project_id
		OR NEW.target_object_id IS DISTINCT FROM OLD.target_object_id
		OR NEW.data_upload_id IS DISTINCT FROM OLD.data_upload_id
		OR NEW.upload_checksum IS DISTINCT FROM OLD.upload_checksum
		OR NEW.version_number IS DISTINCT FROM OLD.version_number
		OR NEW.created_at IS DISTINCT FROM OLD.created_at
	THEN
		RAISE EXCEPTION 'mapping-set provenance is immutable';
	END IF;
	IF OLD.status = 'draft' AND NEW.status = 'draft'
		AND NEW.published_at IS NULL AND NEW.superseded_at IS NULL
		AND NEW.version = OLD.version + 1
	THEN RETURN NEW; END IF;
	IF OLD.status = 'draft' AND NEW.status = 'published'
		AND NEW.name IS NOT DISTINCT FROM OLD.name
		AND NEW.published_at IS NOT NULL AND NEW.superseded_at IS NULL
		AND NEW.version = OLD.version + 1
	THEN RETURN NEW; END IF;
	IF OLD.status = 'published' AND NEW.status = 'superseded'
		AND NEW.name IS NOT DISTINCT FROM OLD.name
		AND NEW.published_at IS NOT DISTINCT FROM OLD.published_at
		AND NEW.superseded_at IS NOT NULL
		AND NEW.version = OLD.version
	THEN RETURN NEW; END IF;
	RAISE EXCEPTION 'mapping-set lifecycle transition is not allowed';
END;
$$;--> statement-breakpoint
CREATE TRIGGER mapping_sets_published_immutable
	BEFORE UPDATE OR DELETE ON mapping_sets
	FOR EACH ROW EXECUTE FUNCTION enforce_mapping_set_immutability();--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_mapping_rule_immutability()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
	old_status mapping_set_status;
	new_status mapping_set_status;
	new_canonical boolean := false;
BEGIN
	IF TG_OP IN ('UPDATE', 'DELETE') THEN
		SELECT status INTO old_status FROM mapping_sets WHERE id = OLD.mapping_set_id;
	END IF;
	IF TG_OP IN ('INSERT', 'UPDATE') THEN
		SELECT mapping_sets.status, implementation_projects.is_canonical_seed
		INTO new_status, new_canonical
		FROM mapping_sets
		JOIN implementation_projects
			ON implementation_projects.workspace_id = mapping_sets.workspace_id
			AND implementation_projects.id = mapping_sets.project_id
		WHERE mapping_sets.id = NEW.mapping_set_id;
	END IF;
	IF TG_OP = 'INSERT' THEN
		IF new_status = 'draft' OR new_canonical THEN RETURN NEW; END IF;
	ELSIF TG_OP = 'DELETE' THEN
		IF old_status = 'draft' THEN RETURN OLD; END IF;
	ELSIF old_status = 'draft' AND new_status = 'draft'
		AND NEW.id IS NOT DISTINCT FROM OLD.id
		AND NEW.workspace_id IS NOT DISTINCT FROM OLD.workspace_id
		AND NEW.project_id IS NOT DISTINCT FROM OLD.project_id
		AND NEW.mapping_set_id IS NOT DISTINCT FROM OLD.mapping_set_id
		AND NEW.created_at IS NOT DISTINCT FROM OLD.created_at
	THEN RETURN NEW;
	END IF;
	RAISE EXCEPTION 'published mapping rules are immutable';
END;
$$;--> statement-breakpoint
CREATE TRIGGER mapping_rules_published_immutable
	BEFORE INSERT OR UPDATE OR DELETE ON mapping_rules
	FOR EACH ROW EXECUTE FUNCTION enforce_mapping_rule_immutability();
