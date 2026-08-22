CREATE TYPE "public"."validation_issue_disposition" AS ENUM('open', 'mapping-fix', 'accepted-exception', 'resolved');--> statement-breakpoint
CREATE TYPE "public"."validation_issue_severity" AS ENUM('warning', 'error', 'blocker');--> statement-breakpoint
CREATE TABLE "validation_issues" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"validation_run_id" text NOT NULL,
	"validation_rule_id" text NOT NULL,
	"row_number" integer NOT NULL,
	"field_key" varchar(100) NOT NULL,
	"severity" "validation_issue_severity" NOT NULL,
	"disposition" "validation_issue_disposition" NOT NULL,
	"safe_preview" varchar(121) NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "validation_issues_row_positive" CHECK ("validation_issues"."row_number" > 0)
);
--> statement-breakpoint
CREATE TABLE "validation_rules" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"validation_run_id" text NOT NULL,
	"field_key" varchar(100) NOT NULL,
	"rule_kind" varchar(40) NOT NULL,
	"severity" "validation_issue_severity" NOT NULL,
	"configuration" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "validation_rules_scoped_id_unique" UNIQUE("workspace_id","project_id","validation_run_id","id"),
	CONSTRAINT "validation_rules_kind_supported" CHECK ("validation_rules"."rule_kind" IN ('required','type','format','enum','uniqueness','reference','relationship','business-rule'))
);
--> statement-breakpoint
CREATE TABLE "validation_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"mapping_set_id" text NOT NULL,
	"validator_version" integer NOT NULL,
	"input_rows" integer NOT NULL,
	"duration_ms" integer NOT NULL,
	"executed_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "validation_runs_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "validation_runs_version_positive" CHECK ("validation_runs"."validator_version" > 0),
	CONSTRAINT "validation_runs_rows_bounded" CHECK ("validation_runs"."input_rows" >= 0 AND "validation_runs"."input_rows" <= 20000),
	CONSTRAINT "validation_runs_duration_non_negative" CHECK ("validation_runs"."duration_ms" >= 0)
);
--> statement-breakpoint
ALTER TABLE "validation_issues" ADD CONSTRAINT "validation_issues_workspace_project_run_fk" FOREIGN KEY ("workspace_id","project_id","validation_run_id") REFERENCES "public"."validation_runs"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "validation_issues" ADD CONSTRAINT "validation_issues_workspace_project_rule_fk" FOREIGN KEY ("workspace_id","project_id","validation_run_id","validation_rule_id") REFERENCES "public"."validation_rules"("workspace_id","project_id","validation_run_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "validation_rules" ADD CONSTRAINT "validation_rules_workspace_project_run_fk" FOREIGN KEY ("workspace_id","project_id","validation_run_id") REFERENCES "public"."validation_runs"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD CONSTRAINT "validation_runs_workspace_project_mapping_fk" FOREIGN KEY ("workspace_id","project_id","mapping_set_id") REFERENCES "public"."mapping_sets"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "validation_issues_filter_idx" ON "validation_issues" USING btree ("workspace_id","project_id","severity","disposition");--> statement-breakpoint
CREATE TRIGGER validation_runs_canonical_read_only BEFORE UPDATE OR DELETE ON validation_runs FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER validation_rules_canonical_read_only BEFORE UPDATE OR DELETE ON validation_rules FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER validation_issues_canonical_read_only BEFORE UPDATE OR DELETE ON validation_issues FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
