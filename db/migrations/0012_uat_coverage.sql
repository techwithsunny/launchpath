CREATE TABLE "uat_case_requirements" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"case_id" text NOT NULL,
	"requirement_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uat_case_requirements_unique" UNIQUE("case_id","requirement_id")
);
--> statement-breakpoint
CREATE TABLE "uat_cases" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"suite_id" text NOT NULL,
	"title" varchar(220) NOT NULL,
	"owner" varchar(160) NOT NULL,
	"test_data" text NOT NULL,
	"steps" jsonb NOT NULL,
	"expected" text NOT NULL,
	"coverage_exception" jsonb,
	"sort_order" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uat_cases_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "uat_cases_suite_order_unique" UNIQUE("suite_id","sort_order"),
	CONSTRAINT "uat_cases_sort_positive" CHECK ("uat_cases"."sort_order" > 0)
);
--> statement-breakpoint
CREATE TABLE "uat_result_events" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"run_id" text NOT NULL,
	"case_id" text NOT NULL,
	"outcome" varchar(20) NOT NULL,
	"prior_result_id" text,
	"recorded_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uat_results_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "uat_results_outcome_supported" CHECK ("uat_result_events"."outcome" IN ('passed','failed','blocked'))
);
--> statement-breakpoint
CREATE TABLE "uat_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"suite_id" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "uat_runs_scoped_id_unique" UNIQUE("workspace_id","project_id","id")
);
--> statement-breakpoint
CREATE TABLE "uat_suites" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"name" varchar(180) NOT NULL,
	"version_number" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uat_suites_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "uat_suites_version_positive" CHECK ("uat_suites"."version_number" > 0)
);
--> statement-breakpoint
ALTER TABLE "uat_case_requirements" ADD CONSTRAINT "uat_case_requirements_scoped_case_fk" FOREIGN KEY ("workspace_id","project_id","case_id") REFERENCES "public"."uat_cases"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uat_case_requirements" ADD CONSTRAINT "uat_case_requirements_scoped_requirement_fk" FOREIGN KEY ("workspace_id","project_id","requirement_id") REFERENCES "public"."requirements"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uat_cases" ADD CONSTRAINT "uat_cases_scoped_suite_fk" FOREIGN KEY ("workspace_id","project_id","suite_id") REFERENCES "public"."uat_suites"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uat_result_events" ADD CONSTRAINT "uat_results_scoped_run_fk" FOREIGN KEY ("workspace_id","project_id","run_id") REFERENCES "public"."uat_runs"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uat_result_events" ADD CONSTRAINT "uat_results_scoped_case_fk" FOREIGN KEY ("workspace_id","project_id","case_id") REFERENCES "public"."uat_cases"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uat_runs" ADD CONSTRAINT "uat_runs_scoped_suite_fk" FOREIGN KEY ("workspace_id","project_id","suite_id") REFERENCES "public"."uat_suites"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uat_suites" ADD CONSTRAINT "uat_suites_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE TRIGGER uat_suites_canonical_read_only BEFORE UPDATE OR DELETE ON uat_suites FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER uat_cases_canonical_read_only BEFORE UPDATE OR DELETE ON uat_cases FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER uat_case_requirements_canonical_read_only BEFORE UPDATE OR DELETE ON uat_case_requirements FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER uat_runs_canonical_read_only BEFORE UPDATE OR DELETE ON uat_runs FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER uat_result_events_canonical_read_only BEFORE UPDATE OR DELETE ON uat_result_events FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
