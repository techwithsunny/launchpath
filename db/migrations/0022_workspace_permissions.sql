CREATE TYPE "public"."membership_status" AS ENUM('active', 'suspended');--> statement-breakpoint
CREATE TABLE "workspace_access_events" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"actor_user_id" text NOT NULL,
	"action" varchar(160) NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"after_summary" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workspace_access_events_action_not_empty" CHECK (length(trim("workspace_access_events"."action")) > 0)
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "auth_subject" varchar(240);--> statement-breakpoint
ALTER TABLE "workspace_memberships" ADD COLUMN "status" "membership_status" DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace_access_events" ADD CONSTRAINT "workspace_access_events_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_access_events" ADD CONSTRAINT "workspace_access_events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "workspace_access_events_workspace_order_idx" ON "workspace_access_events" USING btree ("workspace_id","occurred_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_auth_subject_unique" ON "users" USING btree ("auth_subject");--> statement-breakpoint
CREATE TRIGGER workspace_access_events_append_only
	BEFORE UPDATE OR DELETE ON workspace_access_events
	FOR EACH ROW EXECUTE FUNCTION prevent_audit_event_mutation();
