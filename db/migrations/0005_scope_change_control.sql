CREATE TYPE "public"."approval_outcome" AS ENUM('approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."change_request_status" AS ENUM('proposed', 'needs-information', 'approved', 'rejected', 'superseded');--> statement-breakpoint
CREATE TYPE "public"."impact_level" AS ENUM('none', 'low', 'medium', 'high', 'critical');--> statement-breakpoint
CREATE TYPE "public"."scope_baseline_status" AS ENUM('draft', 'published', 'superseded');--> statement-breakpoint
CREATE TYPE "public"."scope_item_type" AS ENUM('in-scope', 'out-of-scope', 'assumption', 'dependency', 'constraint');--> statement-breakpoint
CREATE TABLE "approval_events" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"subject_type" varchar(80) NOT NULL,
	"subject_id" text NOT NULL,
	"actor_stakeholder_id" text NOT NULL,
	"outcome" "approval_outcome" NOT NULL,
	"statement" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "approval_events_statement_not_empty" CHECK (length(trim("approval_events"."statement")) > 0)
);
--> statement-breakpoint
CREATE TABLE "change_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"key" varchar(40) NOT NULL,
	"reason" text NOT NULL,
	"schedule_impact_days" integer DEFAULT 0 NOT NULL,
	"effort_impact" "impact_level" NOT NULL,
	"risk_impact" "impact_level" NOT NULL,
	"status" "change_request_status" DEFAULT 'proposed' NOT NULL,
	"source_baseline_id" text NOT NULL,
	"resulting_baseline_id" text,
	"owner_stakeholder_id" text NOT NULL,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "change_requests_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "change_requests_project_key_unique" UNIQUE("project_id","key"),
	CONSTRAINT "change_requests_approved_has_result" CHECK ("change_requests"."status" <> 'approved' OR ("change_requests"."resulting_baseline_id" IS NOT NULL AND "change_requests"."decided_at" IS NOT NULL)),
	CONSTRAINT "change_requests_version_positive" CHECK ("change_requests"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "scope_baselines" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"version_number" integer NOT NULL,
	"status" "scope_baseline_status" DEFAULT 'draft' NOT NULL,
	"previous_baseline_id" text,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "scope_baselines_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "scope_baselines_project_version_unique" UNIQUE("project_id","version_number"),
	CONSTRAINT "scope_baselines_version_number_positive" CHECK ("scope_baselines"."version_number" > 0),
	CONSTRAINT "scope_baselines_version_positive" CHECK ("scope_baselines"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "scope_item_requirements" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"scope_item_id" text NOT NULL,
	"requirement_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "scope_item_requirements_unique" UNIQUE("scope_item_id","requirement_id")
);
--> statement-breakpoint
CREATE TABLE "scope_items" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"baseline_id" text NOT NULL,
	"key" varchar(40) NOT NULL,
	"type" "scope_item_type" NOT NULL,
	"statement" text NOT NULL,
	"owner_stakeholder_id" text,
	"owner_exception" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "scope_items_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "scope_items_baseline_key_unique" UNIQUE("baseline_id","key"),
	CONSTRAINT "scope_items_in_scope_owner_or_exception" CHECK ("scope_items"."type" <> 'in-scope' OR "scope_items"."owner_stakeholder_id" IS NOT NULL OR length(trim(coalesce("scope_items"."owner_exception", ''))) > 0),
	CONSTRAINT "scope_items_version_positive" CHECK ("scope_items"."version" > 0)
);
--> statement-breakpoint
ALTER TABLE "approval_events" ADD CONSTRAINT "approval_events_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_events" ADD CONSTRAINT "approval_events_workspace_project_actor_fk" FOREIGN KEY ("workspace_id","project_id","actor_stakeholder_id") REFERENCES "public"."stakeholders"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "change_requests" ADD CONSTRAINT "change_requests_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "change_requests" ADD CONSTRAINT "change_requests_workspace_project_source_baseline_fk" FOREIGN KEY ("workspace_id","project_id","source_baseline_id") REFERENCES "public"."scope_baselines"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "change_requests" ADD CONSTRAINT "change_requests_workspace_project_result_baseline_fk" FOREIGN KEY ("workspace_id","project_id","resulting_baseline_id") REFERENCES "public"."scope_baselines"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "change_requests" ADD CONSTRAINT "change_requests_workspace_project_owner_fk" FOREIGN KEY ("workspace_id","project_id","owner_stakeholder_id") REFERENCES "public"."stakeholders"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scope_baselines" ADD CONSTRAINT "scope_baselines_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scope_item_requirements" ADD CONSTRAINT "scope_item_requirements_workspace_project_item_fk" FOREIGN KEY ("workspace_id","project_id","scope_item_id") REFERENCES "public"."scope_items"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scope_item_requirements" ADD CONSTRAINT "scope_item_requirements_workspace_project_requirement_fk" FOREIGN KEY ("workspace_id","project_id","requirement_id") REFERENCES "public"."requirements"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scope_items" ADD CONSTRAINT "scope_items_workspace_project_baseline_fk" FOREIGN KEY ("workspace_id","project_id","baseline_id") REFERENCES "public"."scope_baselines"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scope_items" ADD CONSTRAINT "scope_items_workspace_project_owner_fk" FOREIGN KEY ("workspace_id","project_id","owner_stakeholder_id") REFERENCES "public"."stakeholders"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "approval_events_project_subject_idx" ON "approval_events" USING btree ("workspace_id","project_id","subject_type","subject_id","occurred_at");--> statement-breakpoint
CREATE INDEX "scope_item_requirements_project_idx" ON "scope_item_requirements" USING btree ("workspace_id","project_id");--> statement-breakpoint
CREATE INDEX "scope_items_project_baseline_idx" ON "scope_items" USING btree ("workspace_id","project_id","baseline_id");--> statement-breakpoint
ALTER TABLE "scope_baselines" ADD CONSTRAINT "scope_baselines_previous_version_fk" FOREIGN KEY ("workspace_id","project_id","previous_baseline_id") REFERENCES "public"."scope_baselines"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE FUNCTION prevent_published_scope_mutation() RETURNS trigger AS $$
DECLARE
	baseline_locked boolean := false;
BEGIN
	IF TG_TABLE_NAME = 'scope_baselines' THEN
		baseline_locked := OLD.status <> 'draft';
	ELSE
		SELECT status <> 'draft' INTO baseline_locked
		FROM scope_baselines
		WHERE workspace_id = OLD.workspace_id
		  AND project_id = OLD.project_id
		  AND id = OLD.baseline_id;
	END IF;

	IF baseline_locked THEN
		RAISE EXCEPTION 'published scope baselines are immutable';
	END IF;
	IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
	RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER scope_baselines_published_immutable
	BEFORE UPDATE OR DELETE ON scope_baselines
	FOR EACH ROW EXECUTE FUNCTION prevent_published_scope_mutation();--> statement-breakpoint
CREATE TRIGGER scope_items_published_immutable
	BEFORE UPDATE OR DELETE ON scope_items
	FOR EACH ROW EXECUTE FUNCTION prevent_published_scope_mutation();--> statement-breakpoint
CREATE TRIGGER scope_item_requirements_canonical_read_only
	BEFORE UPDATE OR DELETE ON scope_item_requirements
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER change_requests_canonical_read_only
	BEFORE UPDATE OR DELETE ON change_requests
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER approval_events_append_only
	BEFORE UPDATE OR DELETE ON approval_events
	FOR EACH ROW EXECUTE FUNCTION prevent_audit_event_mutation();
