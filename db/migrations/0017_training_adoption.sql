CREATE TABLE "adoption_measurements" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"metric_id" text NOT NULL,
	"measured_at" date NOT NULL,
	"value" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "adoption_measurements_scoped_id_unique" UNIQUE("workspace_id","project_id","id")
);
--> statement-breakpoint
CREATE TABLE "adoption_metrics" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"name" varchar(180) NOT NULL,
	"owner" varchar(160) NOT NULL,
	"source" text NOT NULL,
	"baseline" integer NOT NULL,
	"target" integer NOT NULL,
	"unit" varchar(40) NOT NULL,
	"cadence" varchar(80) NOT NULL,
	"caveat" text NOT NULL,
	"direction" varchar(12) NOT NULL,
	"defined_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "adoption_metrics_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "adoption_metrics_direction_supported" CHECK ("adoption_metrics"."direction" IN ('increase','decrease'))
);
--> statement-breakpoint
CREATE TABLE "training_asset_requirements" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"asset_id" text NOT NULL,
	"requirement_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "training_asset_requirements_link_unique" UNIQUE("asset_id","requirement_id")
);
--> statement-breakpoint
CREATE TABLE "training_assets" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"title" varchar(220) NOT NULL,
	"audience" varchar(160) NOT NULL,
	"format" varchar(100) NOT NULL,
	"owner" varchar(160) NOT NULL,
	"version_number" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "training_assets_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "training_assets_version_positive" CHECK ("training_assets"."version_number" > 0)
);
--> statement-breakpoint
CREATE TABLE "training_cohorts" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"name" varchar(180) NOT NULL,
	"audience" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "training_cohorts_scoped_id_unique" UNIQUE("workspace_id","project_id","id")
);
--> statement-breakpoint
CREATE TABLE "training_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"cohort_id" text NOT NULL,
	"asset_ids" jsonb NOT NULL,
	"scheduled_date" date NOT NULL,
	"facilitator" varchar(160) NOT NULL,
	"invite_count" integer NOT NULL,
	"attendance_count" integer NOT NULL,
	"completion_count" integer NOT NULL,
	"feedback_average_basis_points" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "training_sessions_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "training_sessions_counts_valid" CHECK ("training_sessions"."invite_count" >= 0 AND "training_sessions"."attendance_count" >= 0 AND "training_sessions"."completion_count" >= 0 AND "training_sessions"."completion_count" <= "training_sessions"."attendance_count" AND "training_sessions"."attendance_count" <= "training_sessions"."invite_count"),
	CONSTRAINT "training_sessions_feedback_valid" CHECK ("training_sessions"."feedback_average_basis_points" BETWEEN 0 AND 500)
);
--> statement-breakpoint
ALTER TABLE "adoption_measurements" ADD CONSTRAINT "adoption_measurements_scoped_metric_fk" FOREIGN KEY ("workspace_id","project_id","metric_id") REFERENCES "public"."adoption_metrics"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adoption_metrics" ADD CONSTRAINT "adoption_metrics_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_asset_requirements" ADD CONSTRAINT "training_asset_requirements_scoped_asset_fk" FOREIGN KEY ("workspace_id","project_id","asset_id") REFERENCES "public"."training_assets"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_asset_requirements" ADD CONSTRAINT "training_asset_requirements_scoped_requirement_fk" FOREIGN KEY ("workspace_id","project_id","requirement_id") REFERENCES "public"."requirements"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_assets" ADD CONSTRAINT "training_assets_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_cohorts" ADD CONSTRAINT "training_cohorts_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_scoped_cohort_fk" FOREIGN KEY ("workspace_id","project_id","cohort_id") REFERENCES "public"."training_cohorts"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE TRIGGER training_assets_canonical_read_only BEFORE UPDATE OR DELETE ON training_assets FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
--> statement-breakpoint
CREATE TRIGGER training_asset_requirements_canonical_read_only BEFORE UPDATE OR DELETE ON training_asset_requirements FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
--> statement-breakpoint
CREATE TRIGGER training_cohorts_canonical_read_only BEFORE UPDATE OR DELETE ON training_cohorts FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
--> statement-breakpoint
CREATE TRIGGER training_sessions_canonical_read_only BEFORE UPDATE OR DELETE ON training_sessions FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
--> statement-breakpoint
CREATE TRIGGER adoption_metrics_canonical_read_only BEFORE UPDATE OR DELETE ON adoption_metrics FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
--> statement-breakpoint
CREATE TRIGGER adoption_measurements_canonical_read_only BEFORE UPDATE OR DELETE ON adoption_measurements FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
