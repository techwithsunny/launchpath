CREATE TABLE "readiness_calculations" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"policy_version" varchar(40) NOT NULL,
	"previous_calculation_id" text,
	"inputs" jsonb NOT NULL,
	"dimension_results" jsonb NOT NULL,
	"raw_weighted_score" integer NOT NULL,
	"active_caps" jsonb NOT NULL,
	"final_score" integer NOT NULL,
	"label" varchar(40) NOT NULL,
	"explanation" jsonb NOT NULL,
	"changed_record_ids" jsonb NOT NULL,
	"calculated_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "readiness_calculations_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "readiness_calculations_scores_valid" CHECK ("readiness_calculations"."raw_weighted_score" BETWEEN 0 AND 100 AND "readiness_calculations"."final_score" BETWEEN 0 AND 100 AND "readiness_calculations"."final_score" <= "readiness_calculations"."raw_weighted_score"),
	CONSTRAINT "readiness_calculations_label_supported" CHECK ("readiness_calculations"."label" IN ('ready','ready-with-conditions','at-risk','not-ready'))
);
--> statement-breakpoint
ALTER TABLE "readiness_calculations" ADD CONSTRAINT "readiness_calculations_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE TRIGGER readiness_calculations_canonical_read_only BEFORE UPDATE OR DELETE ON readiness_calculations FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
