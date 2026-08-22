CREATE TYPE "public"."process_lane" AS ENUM('current', 'future');--> statement-breakpoint
CREATE TYPE "public"."process_map_status" AS ENUM('draft', 'confirmed', 'superseded');--> statement-breakpoint
CREATE TYPE "public"."process_requirement_context" AS ENUM('stage', 'pain-point');--> statement-breakpoint
CREATE TYPE "public"."process_revision_kind" AS ENUM('created', 'reordered', 'deleted');--> statement-breakpoint
CREATE TABLE "process_maps" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"name" varchar(200) NOT NULL,
	"version_number" integer NOT NULL,
	"status" "process_map_status" DEFAULT 'draft' NOT NULL,
	"confirmed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "process_maps_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "process_maps_project_name_version_unique" UNIQUE("project_id","name","version_number"),
	CONSTRAINT "process_maps_version_number_positive" CHECK ("process_maps"."version_number" > 0),
	CONSTRAINT "process_maps_version_positive" CHECK ("process_maps"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "process_step_requirements" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"process_step_id" text NOT NULL,
	"requirement_id" text NOT NULL,
	"context" "process_requirement_context" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "process_step_requirements_unique" UNIQUE("process_step_id","requirement_id","context")
);
--> statement-breakpoint
CREATE TABLE "process_step_revisions" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"process_step_id" text NOT NULL,
	"revision_number" integer NOT NULL,
	"change_kind" "process_revision_kind" NOT NULL,
	"previous_sort_order" integer NOT NULL,
	"next_sort_order" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"reason" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "process_step_revisions_step_revision_unique" UNIQUE("process_step_id","revision_number"),
	CONSTRAINT "process_step_revisions_number_positive" CHECK ("process_step_revisions"."revision_number" > 0)
);
--> statement-breakpoint
CREATE TABLE "process_steps" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"process_map_id" text NOT NULL,
	"lane" "process_lane" NOT NULL,
	"name" varchar(200) NOT NULL,
	"actor" varchar(160) NOT NULL,
	"inputs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"outputs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"systems" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"pain_points" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"future_state_note" text NOT NULL,
	"sort_order" integer NOT NULL,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "process_steps_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "process_steps_sort_positive" CHECK ("process_steps"."sort_order" > 0),
	CONSTRAINT "process_steps_version_positive" CHECK ("process_steps"."version" > 0)
);
--> statement-breakpoint
ALTER TABLE "process_maps" ADD CONSTRAINT "process_maps_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_step_requirements" ADD CONSTRAINT "process_step_requirements_workspace_project_step_fk" FOREIGN KEY ("workspace_id","project_id","process_step_id") REFERENCES "public"."process_steps"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_step_requirements" ADD CONSTRAINT "process_step_requirements_workspace_project_requirement_fk" FOREIGN KEY ("workspace_id","project_id","requirement_id") REFERENCES "public"."requirements"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_step_revisions" ADD CONSTRAINT "process_step_revisions_workspace_project_step_fk" FOREIGN KEY ("workspace_id","project_id","process_step_id") REFERENCES "public"."process_steps"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "process_steps" ADD CONSTRAINT "process_steps_workspace_project_map_fk" FOREIGN KEY ("workspace_id","project_id","process_map_id") REFERENCES "public"."process_maps"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "process_step_requirements_project_idx" ON "process_step_requirements" USING btree ("workspace_id","project_id");--> statement-breakpoint
CREATE INDEX "process_step_revisions_project_idx" ON "process_step_revisions" USING btree ("workspace_id","project_id");--> statement-breakpoint
CREATE INDEX "process_steps_map_lane_order_idx" ON "process_steps" USING btree ("workspace_id","project_id","process_map_id","lane","sort_order");--> statement-breakpoint
CREATE FUNCTION prevent_process_step_hard_delete() RETURNS trigger AS $$
BEGIN
	RAISE EXCEPTION 'process steps must be tombstoned and revisioned, not deleted';
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER process_steps_no_hard_delete
	BEFORE DELETE ON process_steps
	FOR EACH ROW EXECUTE FUNCTION prevent_process_step_hard_delete();--> statement-breakpoint
CREATE TRIGGER process_maps_canonical_read_only
	BEFORE UPDATE OR DELETE ON process_maps
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER process_steps_canonical_read_only
	BEFORE UPDATE ON process_steps
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER process_step_requirements_canonical_read_only
	BEFORE UPDATE OR DELETE ON process_step_requirements
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER process_step_revisions_append_only
	BEFORE UPDATE OR DELETE ON process_step_revisions
	FOR EACH ROW EXECUTE FUNCTION prevent_audit_event_mutation();
