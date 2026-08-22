CREATE TYPE "public"."membership_role" AS ENUM('owner', 'implementation-lead', 'contributor', 'viewer');--> statement-breakpoint
CREATE TYPE "public"."milestone_status" AS ENUM('planned', 'on-track', 'at-risk', 'blocked', 'complete');--> statement-breakpoint
CREATE TYPE "public"."project_phase" AS ENUM('draft', 'discovery', 'design', 'configure', 'validate', 'ready-for-go-live', 'live', 'adoption', 'complete');--> statement-breakpoint
CREATE TYPE "public"."risk_level" AS ENUM('low', 'medium', 'high', 'critical');--> statement-breakpoint
CREATE TYPE "public"."risk_status" AS ENUM('open', 'mitigating', 'accepted', 'closed');--> statement-breakpoint
CREATE TYPE "public"."task_status" AS ENUM('to-do', 'in-progress', 'blocked', 'done');--> statement-breakpoint
CREATE TABLE "audit_events" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"actor_id" text NOT NULL,
	"actor_kind" varchar(40) NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"action" varchar(160) NOT NULL,
	"entity_type" varchar(100) NOT NULL,
	"entity_id" text NOT NULL,
	"reason" text,
	"correlation_id" varchar(160) NOT NULL,
	"source" varchar(40) NOT NULL,
	"before_summary" jsonb,
	"after_summary" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "audit_events_workspace_correlation_id_unique" UNIQUE("workspace_id","correlation_id","id"),
	CONSTRAINT "audit_events_action_not_empty" CHECK (length(trim("audit_events"."action")) > 0)
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"name" varchar(200) NOT NULL,
	"is_fictional" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "customers_workspace_id_id_unique" UNIQUE("workspace_id","id"),
	CONSTRAINT "customers_version_positive" CHECK ("customers"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "implementation_projects" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"name" varchar(200) NOT NULL,
	"objective" text NOT NULL,
	"phase" "project_phase" DEFAULT 'draft' NOT NULL,
	"target_go_live_date" date,
	"is_canonical_seed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "implementation_projects_workspace_id_id_unique" UNIQUE("workspace_id","id"),
	CONSTRAINT "implementation_projects_version_positive" CHECK ("implementation_projects"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "milestones" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"name" varchar(200) NOT NULL,
	"status" "milestone_status" DEFAULT 'planned' NOT NULL,
	"target_date" date NOT NULL,
	"forecast_date" date,
	"actual_date" date,
	"owner_stakeholder_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "milestones_workspace_id_id_unique" UNIQUE("workspace_id","id"),
	CONSTRAINT "milestones_version_positive" CHECK ("milestones"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "project_workstreams" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"name" varchar(160) NOT NULL,
	"sort_order" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "project_workstreams_workspace_id_id_unique" UNIQUE("workspace_id","id"),
	CONSTRAINT "project_workstreams_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "project_workstreams_project_name_unique" UNIQUE("project_id","name"),
	CONSTRAINT "project_workstreams_sort_order_positive" CHECK ("project_workstreams"."sort_order" > 0),
	CONSTRAINT "project_workstreams_version_positive" CHECK ("project_workstreams"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "risks" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"title" varchar(240) NOT NULL,
	"status" "risk_status" DEFAULT 'open' NOT NULL,
	"probability" smallint NOT NULL,
	"impact" "risk_level" NOT NULL,
	"trigger" text,
	"mitigation" text,
	"contingency" text,
	"owner_stakeholder_id" text,
	"due_date" date,
	"review_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "risks_workspace_id_id_unique" UNIQUE("workspace_id","id"),
	CONSTRAINT "risks_probability_range" CHECK ("risks"."probability" between 1 and 5),
	CONSTRAINT "risks_version_positive" CHECK ("risks"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "seed_versions" (
	"id" text PRIMARY KEY NOT NULL,
	"version" integer NOT NULL,
	"checksum" varchar(128) NOT NULL,
	"applied_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stakeholders" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"name" varchar(160) NOT NULL,
	"role" varchar(160) NOT NULL,
	"organisation" varchar(200) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "stakeholders_workspace_id_id_unique" UNIQUE("workspace_id","id"),
	CONSTRAINT "stakeholders_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "stakeholders_version_positive" CHECK ("stakeholders"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"workstream_id" text,
	"title" varchar(240) NOT NULL,
	"status" "task_status" DEFAULT 'to-do' NOT NULL,
	"due_date" date,
	"owner_stakeholder_id" text,
	"is_blocker" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "tasks_workspace_id_id_unique" UNIQUE("workspace_id","id"),
	CONSTRAINT "tasks_version_positive" CHECK ("tasks"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"display_name" varchar(160) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "users_version_positive" CHECK ("users"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "workspace_memberships" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"user_id" text NOT NULL,
	"role" "membership_role" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "workspace_memberships_workspace_user_unique" UNIQUE("workspace_id","user_id"),
	CONSTRAINT "workspace_memberships_workspace_id_id_unique" UNIQUE("workspace_id","id"),
	CONSTRAINT "workspace_memberships_version_positive" CHECK ("workspace_memberships"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "workspaces" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" varchar(80) NOT NULL,
	"name" varchar(160) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "workspaces_slug_unique" UNIQUE("slug"),
	CONSTRAINT "workspaces_version_positive" CHECK ("workspaces"."version" > 0)
);
--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "implementation_projects" ADD CONSTRAINT "implementation_projects_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "implementation_projects" ADD CONSTRAINT "implementation_projects_workspace_customer_fk" FOREIGN KEY ("workspace_id","customer_id") REFERENCES "public"."customers"("workspace_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_workspace_project_owner_fk" FOREIGN KEY ("workspace_id","project_id","owner_stakeholder_id") REFERENCES "public"."stakeholders"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_workstreams" ADD CONSTRAINT "project_workstreams_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_workstreams" ADD CONSTRAINT "project_workstreams_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risks" ADD CONSTRAINT "risks_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risks" ADD CONSTRAINT "risks_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "risks" ADD CONSTRAINT "risks_workspace_project_owner_fk" FOREIGN KEY ("workspace_id","project_id","owner_stakeholder_id") REFERENCES "public"."stakeholders"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stakeholders" ADD CONSTRAINT "stakeholders_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stakeholders" ADD CONSTRAINT "stakeholders_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_workspace_project_workstream_fk" FOREIGN KEY ("workspace_id","project_id","workstream_id") REFERENCES "public"."project_workstreams"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_workspace_project_owner_fk" FOREIGN KEY ("workspace_id","project_id","owner_stakeholder_id") REFERENCES "public"."stakeholders"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_memberships" ADD CONSTRAINT "workspace_memberships_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_memberships" ADD CONSTRAINT "workspace_memberships_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_events_workspace_order_idx" ON "audit_events" USING btree ("workspace_id","occurred_at","id");--> statement-breakpoint
CREATE INDEX "customers_workspace_idx" ON "customers" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "implementation_projects_workspace_idx" ON "implementation_projects" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "milestones_workspace_project_idx" ON "milestones" USING btree ("workspace_id","project_id");--> statement-breakpoint
CREATE INDEX "risks_workspace_project_idx" ON "risks" USING btree ("workspace_id","project_id");--> statement-breakpoint
CREATE INDEX "stakeholders_workspace_project_idx" ON "stakeholders" USING btree ("workspace_id","project_id");--> statement-breakpoint
CREATE INDEX "tasks_workspace_project_idx" ON "tasks" USING btree ("workspace_id","project_id");--> statement-breakpoint
CREATE INDEX "workspace_memberships_workspace_idx" ON "workspace_memberships" USING btree ("workspace_id");--> statement-breakpoint
CREATE FUNCTION prevent_audit_event_mutation() RETURNS trigger AS $$
BEGIN
	RAISE EXCEPTION 'audit_events is append-only';
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER audit_events_append_only
	BEFORE UPDATE OR DELETE ON "audit_events"
	FOR EACH ROW EXECUTE FUNCTION prevent_audit_event_mutation();
