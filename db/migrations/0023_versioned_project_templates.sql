CREATE TYPE "public"."project_template_status" AS ENUM('draft', 'published', 'retired');--> statement-breakpoint
CREATE TABLE "project_template_versions" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"template_id" text NOT NULL,
	"version_number" integer NOT NULL,
	"name" varchar(160) NOT NULL,
	"description" text NOT NULL,
	"content" jsonb NOT NULL,
	"published_at" timestamp with time zone NOT NULL,
	"published_by_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_template_versions_workspace_id_id_unique" UNIQUE("workspace_id","id"),
	CONSTRAINT "project_template_versions_number_unique" UNIQUE("workspace_id","template_id","version_number"),
	CONSTRAINT "project_template_versions_number_positive" CHECK ("project_template_versions"."version_number" > 0)
);
--> statement-breakpoint
CREATE TABLE "project_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"slug" varchar(80) NOT NULL,
	"name" varchar(160) NOT NULL,
	"description" text NOT NULL,
	"status" "project_template_status" DEFAULT 'draft' NOT NULL,
	"draft_content" jsonb NOT NULL,
	"latest_published_version" integer,
	"created_by_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "project_templates_workspace_slug_unique" UNIQUE("workspace_id","slug"),
	CONSTRAINT "project_templates_workspace_id_id_unique" UNIQUE("workspace_id","id"),
	CONSTRAINT "project_templates_version_positive" CHECK ("project_templates"."version" > 0),
	CONSTRAINT "project_templates_latest_version_positive" CHECK ("project_templates"."latest_published_version" is null or "project_templates"."latest_published_version" > 0)
);
--> statement-breakpoint
ALTER TABLE "project_template_versions" ADD CONSTRAINT "project_template_versions_published_by_user_id_users_id_fk" FOREIGN KEY ("published_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_template_versions" ADD CONSTRAINT "project_template_versions_workspace_template_fk" FOREIGN KEY ("workspace_id","template_id") REFERENCES "public"."project_templates"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_templates" ADD CONSTRAINT "project_templates_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_templates" ADD CONSTRAINT "project_templates_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "project_template_versions_workspace_template_idx" ON "project_template_versions" USING btree ("workspace_id","template_id");--> statement-breakpoint
CREATE INDEX "project_templates_workspace_idx" ON "project_templates" USING btree ("workspace_id");--> statement-breakpoint
CREATE TRIGGER project_template_versions_append_only
	BEFORE UPDATE OR DELETE ON project_template_versions
	FOR EACH ROW EXECUTE FUNCTION prevent_audit_event_mutation();
