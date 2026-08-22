CREATE TABLE "migration_preview_decisions" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"preview_id" text NOT NULL,
	"outcome" "approval_outcome" NOT NULL,
	"actor_role" varchar(80) NOT NULL,
	"statement" text NOT NULL,
	"decided_at" timestamp with time zone NOT NULL,
	"evidence" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "migration_preview_decisions_preview_unique" UNIQUE("preview_id")
);
--> statement-breakpoint
CREATE TABLE "migration_previews" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"validation_run_id" text NOT NULL,
	"source_checksum" varchar(80) NOT NULL,
	"target_schema_version" integer NOT NULL,
	"mapping_set_version" integer NOT NULL,
	"validator_version" integer NOT NULL,
	"input_rows" integer NOT NULL,
	"accepted_rows" integer NOT NULL,
	"rejected_rows" integer NOT NULL,
	"skipped_rows" integer NOT NULL,
	"duplicate_rows" integer NOT NULL,
	"warning_rows" integer NOT NULL,
	"exceptions" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "migration_previews_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "migration_previews_reconciled" CHECK ("migration_previews"."input_rows" = "migration_previews"."accepted_rows" + "migration_previews"."rejected_rows" + "migration_previews"."skipped_rows"),
	CONSTRAINT "migration_previews_versions_positive" CHECK ("migration_previews"."target_schema_version" > 0 AND "migration_previews"."mapping_set_version" > 0 AND "migration_previews"."validator_version" > 0),
	CONSTRAINT "migration_previews_counts_non_negative" CHECK ("migration_previews"."input_rows" >= 0 AND "migration_previews"."accepted_rows" >= 0 AND "migration_previews"."rejected_rows" >= 0 AND "migration_previews"."skipped_rows" >= 0 AND "migration_previews"."duplicate_rows" >= 0 AND "migration_previews"."warning_rows" >= 0)
);
--> statement-breakpoint
ALTER TABLE "migration_preview_decisions" ADD CONSTRAINT "migration_preview_decisions_scoped_preview_fk" FOREIGN KEY ("workspace_id","project_id","preview_id") REFERENCES "public"."migration_previews"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "migration_previews" ADD CONSTRAINT "migration_previews_workspace_project_validation_fk" FOREIGN KEY ("workspace_id","project_id","validation_run_id") REFERENCES "public"."validation_runs"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE TRIGGER migration_previews_canonical_read_only BEFORE UPDATE OR DELETE ON migration_previews FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER migration_preview_decisions_canonical_read_only BEFORE UPDATE OR DELETE ON migration_preview_decisions FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
