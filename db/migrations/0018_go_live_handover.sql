CREATE TABLE "go_live_records" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"readiness_calculation_id" text NOT NULL,
	"readiness_policy_version" varchar(40) NOT NULL,
	"recommendation" varchar(40) NOT NULL,
	"conditions" jsonb NOT NULL,
	"decision" varchar(40) NOT NULL,
	"decision_statement" text NOT NULL,
	"decided_at" timestamp with time zone NOT NULL,
	"actual_go_live_at" timestamp with time zone,
	"rollback_reference" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "go_live_records_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "go_live_records_recommendation_supported" CHECK ("go_live_records"."recommendation" IN ('go','go-with-conditions','no-go')),
	CONSTRAINT "go_live_records_decision_supported" CHECK ("go_live_records"."decision" IN ('approved','approved-with-conditions','deferred')),
	CONSTRAINT "go_live_records_statement_not_empty" CHECK (length(trim("go_live_records"."decision_statement")) > 0),
	CONSTRAINT "go_live_records_rollback_reference_not_empty" CHECK (length(trim("go_live_records"."rollback_reference")) > 0)
);
--> statement-breakpoint
ALTER TABLE "go_live_records" ADD CONSTRAINT "go_live_records_scoped_readiness_fk" FOREIGN KEY ("workspace_id","project_id","readiness_calculation_id") REFERENCES "public"."readiness_calculations"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE TRIGGER go_live_records_canonical_read_only BEFORE UPDATE OR DELETE ON go_live_records FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
