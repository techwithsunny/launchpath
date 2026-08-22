CREATE TABLE "sign_off_events" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"policy_id" text NOT NULL,
	"requirement_id" text NOT NULL,
	"outcome" varchar(20) NOT NULL,
	"signer_role" varchar(100) NOT NULL,
	"statement" text NOT NULL,
	"known_issue_ids" jsonb NOT NULL,
	"readiness_policy_version" varchar(40) NOT NULL,
	"scope_version" integer NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"supersedes_event_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sign_off_events_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "sign_off_events_outcome_supported" CHECK ("sign_off_events"."outcome" IN ('signed','rejected','superseded')),
	CONSTRAINT "sign_off_events_statement_not_empty" CHECK (length(trim("sign_off_events"."statement")) > 0),
	CONSTRAINT "sign_off_events_scope_version_positive" CHECK ("sign_off_events"."scope_version" > 0)
);
--> statement-breakpoint
CREATE TABLE "sign_off_policies" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"version" varchar(80) NOT NULL,
	"current_scope_version" integer NOT NULL,
	"required_signers" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sign_off_policies_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "sign_off_policies_scope_version_positive" CHECK ("sign_off_policies"."current_scope_version" > 0)
);
--> statement-breakpoint
CREATE TABLE "sign_off_scope_changes" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"policy_id" text NOT NULL,
	"scope_version" integer NOT NULL,
	"affected_scopes" jsonb NOT NULL,
	"reason" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sign_off_scope_changes_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "sign_off_scope_changes_version_positive" CHECK ("sign_off_scope_changes"."scope_version" > 0),
	CONSTRAINT "sign_off_scope_changes_reason_not_empty" CHECK (length(trim("sign_off_scope_changes"."reason")) > 0)
);
--> statement-breakpoint
ALTER TABLE "sign_off_events" ADD CONSTRAINT "sign_off_events_scoped_policy_fk" FOREIGN KEY ("workspace_id","project_id","policy_id") REFERENCES "public"."sign_off_policies"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sign_off_policies" ADD CONSTRAINT "sign_off_policies_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sign_off_scope_changes" ADD CONSTRAINT "sign_off_scope_changes_scoped_policy_fk" FOREIGN KEY ("workspace_id","project_id","policy_id") REFERENCES "public"."sign_off_policies"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE TRIGGER sign_off_policies_canonical_read_only BEFORE UPDATE OR DELETE ON sign_off_policies FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
--> statement-breakpoint
CREATE TRIGGER sign_off_scope_changes_canonical_read_only BEFORE UPDATE OR DELETE ON sign_off_scope_changes FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
--> statement-breakpoint
CREATE TRIGGER sign_off_events_canonical_read_only BEFORE UPDATE OR DELETE ON sign_off_events FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
