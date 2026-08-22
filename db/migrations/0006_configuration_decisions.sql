CREATE TYPE "public"."configuration_decision_status" AS ENUM('proposed', 'needs-information', 'approved', 'rejected', 'superseded');--> statement-breakpoint
CREATE TABLE "configuration_decision_options" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"decision_id" text NOT NULL,
	"label" varchar(200) NOT NULL,
	"description" text NOT NULL,
	"selected" boolean DEFAULT false NOT NULL,
	"sort_order" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "configuration_decision_options_decision_label_unique" UNIQUE("decision_id","label"),
	CONSTRAINT "configuration_decision_options_decision_order_unique" UNIQUE("decision_id","sort_order"),
	CONSTRAINT "configuration_decision_options_sort_positive" CHECK ("configuration_decision_options"."sort_order" > 0)
);
--> statement-breakpoint
CREATE TABLE "configuration_decision_requirements" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"decision_id" text NOT NULL,
	"requirement_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "configuration_decision_requirements_unique" UNIQUE("decision_id","requirement_id")
);
--> statement-breakpoint
CREATE TABLE "configuration_decisions" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"key" varchar(40) NOT NULL,
	"title" varchar(200) NOT NULL,
	"rationale" text NOT NULL,
	"selected_option" varchar(200),
	"owner_stakeholder_id" text NOT NULL,
	"due_date" date NOT NULL,
	"status" "configuration_decision_status" DEFAULT 'proposed' NOT NULL,
	"superseded_by_decision_id" text,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "configuration_decisions_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "configuration_decisions_project_key_unique" UNIQUE("project_id","key"),
	CONSTRAINT "configuration_decisions_approved_complete" CHECK ("configuration_decisions"."status" <> 'approved' OR ("configuration_decisions"."selected_option" IS NOT NULL AND length(trim("configuration_decisions"."selected_option")) > 0 AND "configuration_decisions"."decided_at" IS NOT NULL)),
	CONSTRAINT "configuration_decisions_superseded_has_replacement" CHECK ("configuration_decisions"."status" <> 'superseded' OR "configuration_decisions"."superseded_by_decision_id" IS NOT NULL),
	CONSTRAINT "configuration_decisions_version_positive" CHECK ("configuration_decisions"."version" > 0)
);
--> statement-breakpoint
ALTER TABLE "configuration_decision_options" ADD CONSTRAINT "configuration_decision_options_workspace_project_decision_fk" FOREIGN KEY ("workspace_id","project_id","decision_id") REFERENCES "public"."configuration_decisions"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "configuration_decision_requirements" ADD CONSTRAINT "configuration_decision_requirements_workspace_project_decision_fk" FOREIGN KEY ("workspace_id","project_id","decision_id") REFERENCES "public"."configuration_decisions"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "configuration_decision_requirements" ADD CONSTRAINT "configuration_decision_requirements_workspace_project_requirement_fk" FOREIGN KEY ("workspace_id","project_id","requirement_id") REFERENCES "public"."requirements"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "configuration_decisions" ADD CONSTRAINT "configuration_decisions_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "configuration_decisions" ADD CONSTRAINT "configuration_decisions_workspace_project_owner_fk" FOREIGN KEY ("workspace_id","project_id","owner_stakeholder_id") REFERENCES "public"."stakeholders"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "configuration_decision_requirements_project_idx" ON "configuration_decision_requirements" USING btree ("workspace_id","project_id");--> statement-breakpoint
CREATE INDEX "configuration_decisions_project_status_due_idx" ON "configuration_decisions" USING btree ("workspace_id","project_id","status","due_date");--> statement-breakpoint
ALTER TABLE "configuration_decisions" ADD CONSTRAINT "configuration_decisions_superseded_by_fk" FOREIGN KEY ("workspace_id","project_id","superseded_by_decision_id") REFERENCES "public"."configuration_decisions"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "configuration_decision_one_selected_option" ON "configuration_decision_options" ("decision_id") WHERE "selected" = true;--> statement-breakpoint
CREATE TRIGGER configuration_decisions_canonical_read_only
	BEFORE UPDATE OR DELETE ON configuration_decisions
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER configuration_decision_options_canonical_read_only
	BEFORE UPDATE OR DELETE ON configuration_decision_options
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER configuration_decision_requirements_canonical_read_only
	BEFORE UPDATE OR DELETE ON configuration_decision_requirements
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
