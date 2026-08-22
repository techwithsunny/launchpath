CREATE TYPE "public"."mapping_set_status" AS ENUM('draft', 'published', 'superseded');--> statement-breakpoint
CREATE TABLE "mapping_rules" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"mapping_set_id" text NOT NULL,
	"target_field_key" varchar(100) NOT NULL,
	"rule_kind" varchar(40) NOT NULL,
	"configuration" jsonb NOT NULL,
	"sort_order" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mapping_rules_set_target_unique" UNIQUE("mapping_set_id","target_field_key"),
	CONSTRAINT "mapping_rules_set_order_unique" UNIQUE("mapping_set_id","sort_order"),
	CONSTRAINT "mapping_rules_sort_positive" CHECK ("mapping_rules"."sort_order" > 0),
	CONSTRAINT "mapping_rules_kind_supported" CHECK ("mapping_rules"."rule_kind" IN ('copy','rename','fixed','date','enum','concatenate','split','trim','case','lookup'))
);
--> statement-breakpoint
CREATE TABLE "mapping_sets" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"target_object_id" text NOT NULL,
	"version_number" integer NOT NULL,
	"status" "mapping_set_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mapping_sets_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "mapping_sets_object_version_unique" UNIQUE("target_object_id","version_number"),
	CONSTRAINT "mapping_sets_version_positive" CHECK ("mapping_sets"."version_number" > 0)
);
--> statement-breakpoint
ALTER TABLE "mapping_rules" ADD CONSTRAINT "mapping_rules_workspace_project_set_fk" FOREIGN KEY ("workspace_id","project_id","mapping_set_id") REFERENCES "public"."mapping_sets"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mapping_sets" ADD CONSTRAINT "mapping_sets_workspace_project_object_fk" FOREIGN KEY ("workspace_id","project_id","target_object_id") REFERENCES "public"."target_objects"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE TRIGGER mapping_sets_canonical_read_only
	BEFORE UPDATE OR DELETE ON mapping_sets
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER mapping_rules_canonical_read_only
	BEFORE UPDATE OR DELETE ON mapping_rules
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
