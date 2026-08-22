CREATE TABLE "defect_retest_events" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"defect_id" text NOT NULL,
	"outcome" varchar(12) NOT NULL,
	"evidence" text NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "defect_retests_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "defect_retests_outcome_supported" CHECK ("defect_retest_events"."outcome" IN ('passed','failed'))
);
--> statement-breakpoint
CREATE TABLE "defects" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"title" varchar(240) NOT NULL,
	"severity" varchar(2) NOT NULL,
	"state" varchar(40) NOT NULL,
	"owner" varchar(160) NOT NULL,
	"fix_target" varchar(180) NOT NULL,
	"evidence" text NOT NULL,
	"resolution" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "defects_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "defects_severity_supported" CHECK ("defects"."severity" IN ('S1','S2','S3','S4')),
	CONSTRAINT "defects_state_supported" CHECK ("defects"."state" IN ('open','fixed-awaiting-retest','closed','accepted-known-issue'))
);
--> statement-breakpoint
CREATE TABLE "known_issue_exceptions" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"defect_id" text NOT NULL,
	"reason" text NOT NULL,
	"approved_by_role" varchar(80) NOT NULL,
	"approved_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "known_issue_exceptions_defect_unique" UNIQUE("defect_id")
);
--> statement-breakpoint
ALTER TABLE "defect_retest_events" ADD CONSTRAINT "defect_retests_scoped_defect_fk" FOREIGN KEY ("workspace_id","project_id","defect_id") REFERENCES "public"."defects"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "defects" ADD CONSTRAINT "defects_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "known_issue_exceptions" ADD CONSTRAINT "known_issue_exceptions_scoped_defect_fk" FOREIGN KEY ("workspace_id","project_id","defect_id") REFERENCES "public"."defects"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE TRIGGER defects_canonical_read_only BEFORE UPDATE OR DELETE ON defects FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
--> statement-breakpoint
CREATE TRIGGER defect_retest_events_canonical_read_only BEFORE UPDATE OR DELETE ON defect_retest_events FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
--> statement-breakpoint
CREATE TRIGGER known_issue_exceptions_canonical_read_only BEFORE UPDATE OR DELETE ON known_issue_exceptions FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
