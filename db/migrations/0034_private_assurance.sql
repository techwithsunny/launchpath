CREATE TABLE "handover_versions" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"version_number" integer NOT NULL,
	"readiness_calculation_id" text NOT NULL,
	"go_live_record_id" text,
	"rows" jsonb NOT NULL,
	"content_digest" varchar(71) NOT NULL,
	"issued_by_user_id" text NOT NULL,
	"issued_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "handover_versions_project_number_unique" UNIQUE("project_id","version_number"),
	CONSTRAINT "handover_versions_number_positive" CHECK ("handover_versions"."version_number" > 0),
	CONSTRAINT "handover_versions_digest_sha256" CHECK ("handover_versions"."content_digest" ~ '^sha256:[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE TABLE "readiness_check_statements" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"check_id" varchar(80) NOT NULL,
	"kind" varchar(20) NOT NULL,
	"statement" text NOT NULL,
	"actor_user_id" text NOT NULL,
	"audit_event_id" text NOT NULL,
	"sequence" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "readiness_check_statements_sequence_unique" UNIQUE("project_id","check_id","sequence"),
	CONSTRAINT "readiness_check_statements_kind_supported" CHECK ("readiness_check_statements"."kind" IN ('attested','not-applicable','withdrawn')),
	CONSTRAINT "readiness_check_statements_statement_not_empty" CHECK (length(trim("readiness_check_statements"."statement")) > 0)
);
--> statement-breakpoint
ALTER TABLE "known_issue_exceptions" DROP CONSTRAINT "known_issue_exceptions_defect_unique";--> statement-breakpoint
ALTER TABLE "uat_result_events" DROP CONSTRAINT "uat_results_outcome_supported";--> statement-breakpoint
ALTER TABLE "approval_events" ALTER COLUMN "actor_stakeholder_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "approval_events" ADD COLUMN "actor_user_id" text;--> statement-breakpoint
ALTER TABLE "defect_retest_events" ADD COLUMN "fix_cycle" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "defect_retest_events" ADD COLUMN "actor_user_id" text;--> statement-breakpoint
ALTER TABLE "defects" ADD COLUMN "environment" varchar(160);--> statement-breakpoint
ALTER TABLE "defects" ADD COLUMN "expected_behaviour" text;--> statement-breakpoint
ALTER TABLE "defects" ADD COLUMN "actual_behaviour" text;--> statement-breakpoint
ALTER TABLE "defects" ADD COLUMN "reproducibility" varchar(20);--> statement-breakpoint
ALTER TABLE "defects" ADD COLUMN "source_result_id" text;--> statement-breakpoint
ALTER TABLE "defects" ADD COLUMN "fix_cycle" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "defects" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "defects" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "go_live_records" ADD COLUMN "decided_by_user_id" text;--> statement-breakpoint
ALTER TABLE "known_issue_exceptions" ADD COLUMN "fix_cycle" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "known_issue_exceptions" ADD COLUMN "approved_by_user_id" text;--> statement-breakpoint
ALTER TABLE "readiness_calculations" ADD COLUMN "evidence_digest" varchar(71);--> statement-breakpoint
ALTER TABLE "sign_off_events" ADD COLUMN "signer_name" varchar(160);--> statement-breakpoint
ALTER TABLE "sign_off_events" ADD COLUMN "signer_user_id" text;--> statement-breakpoint
ALTER TABLE "training_sessions" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "training_sessions" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "uat_cases" ADD COLUMN "objective" text;--> statement-breakpoint
ALTER TABLE "uat_cases" ADD COLUMN "preconditions" text;--> statement-breakpoint
ALTER TABLE "uat_cases" ADD COLUMN "priority" "requirement_priority" DEFAULT 'medium' NOT NULL;--> statement-breakpoint
ALTER TABLE "uat_cases" ADD COLUMN "evidence_requirement" text;--> statement-breakpoint
ALTER TABLE "uat_cases" ADD COLUMN "replaces_case_id" text;--> statement-breakpoint
ALTER TABLE "uat_cases" ADD COLUMN "retired_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "uat_cases" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "uat_cases" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "uat_result_events" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "uat_result_events" ADD COLUMN "actor_user_id" text;--> statement-breakpoint
ALTER TABLE "handover_versions" ADD CONSTRAINT "handover_versions_issued_by_user_id_users_id_fk" FOREIGN KEY ("issued_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "handover_versions" ADD CONSTRAINT "handover_versions_scoped_readiness_fk" FOREIGN KEY ("workspace_id","project_id","readiness_calculation_id") REFERENCES "public"."readiness_calculations"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "handover_versions" ADD CONSTRAINT "handover_versions_scoped_go_live_fk" FOREIGN KEY ("workspace_id","project_id","go_live_record_id") REFERENCES "public"."go_live_records"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "readiness_check_statements" ADD CONSTRAINT "readiness_check_statements_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "readiness_check_statements" ADD CONSTRAINT "readiness_check_statements_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_events" ADD CONSTRAINT "approval_events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "defect_retest_events" ADD CONSTRAINT "defect_retest_events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "defects" ADD CONSTRAINT "defects_scoped_source_result_fk" FOREIGN KEY ("workspace_id","project_id","source_result_id") REFERENCES "public"."uat_result_events"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "go_live_records" ADD CONSTRAINT "go_live_records_decided_by_user_id_users_id_fk" FOREIGN KEY ("decided_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "known_issue_exceptions" ADD CONSTRAINT "known_issue_exceptions_approved_by_user_id_users_id_fk" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sign_off_events" ADD CONSTRAINT "sign_off_events_signer_user_id_users_id_fk" FOREIGN KEY ("signer_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uat_result_events" ADD CONSTRAINT "uat_result_events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "uat_results_one_successor" ON "uat_result_events" USING btree ("prior_result_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uat_results_one_first" ON "uat_result_events" USING btree ("case_id") WHERE "uat_result_events"."prior_result_id" IS NULL;--> statement-breakpoint
ALTER TABLE "known_issue_exceptions" ADD CONSTRAINT "known_issue_exceptions_defect_cycle_unique" UNIQUE("defect_id","fix_cycle");--> statement-breakpoint
ALTER TABLE "approval_events" ADD CONSTRAINT "approval_events_actor_named" CHECK (num_nonnulls("approval_events"."actor_stakeholder_id", "approval_events"."actor_user_id") = 1);--> statement-breakpoint
ALTER TABLE "defects" ADD CONSTRAINT "defects_versions_positive" CHECK ("defects"."version" > 0 AND "defects"."fix_cycle" > 0);--> statement-breakpoint
ALTER TABLE "uat_cases" ADD CONSTRAINT "uat_cases_version_positive" CHECK ("uat_cases"."version" > 0);--> statement-breakpoint
ALTER TABLE "uat_result_events" ADD CONSTRAINT "uat_results_skip_has_reason" CHECK ("uat_result_events"."outcome" <> 'skipped' OR length(trim(coalesce("uat_result_events"."note", ''))) > 0);--> statement-breakpoint
ALTER TABLE "uat_result_events" ADD CONSTRAINT "uat_results_outcome_supported" CHECK ("uat_result_events"."outcome" IN ('passed','failed','blocked','skipped'));--> statement-breakpoint
CREATE TRIGGER uat_result_events_append_only BEFORE UPDATE OR DELETE ON uat_result_events FOR EACH ROW EXECUTE FUNCTION prevent_audit_event_mutation();--> statement-breakpoint
CREATE TRIGGER defect_retest_events_append_only BEFORE UPDATE OR DELETE ON defect_retest_events FOR EACH ROW EXECUTE FUNCTION prevent_audit_event_mutation();--> statement-breakpoint
CREATE TRIGGER known_issue_exceptions_append_only BEFORE UPDATE OR DELETE ON known_issue_exceptions FOR EACH ROW EXECUTE FUNCTION prevent_audit_event_mutation();--> statement-breakpoint
CREATE TRIGGER sign_off_policies_append_only BEFORE UPDATE OR DELETE ON sign_off_policies FOR EACH ROW EXECUTE FUNCTION prevent_audit_event_mutation();--> statement-breakpoint
CREATE TRIGGER sign_off_events_append_only BEFORE UPDATE OR DELETE ON sign_off_events FOR EACH ROW EXECUTE FUNCTION prevent_audit_event_mutation();--> statement-breakpoint
CREATE TRIGGER readiness_calculations_append_only BEFORE UPDATE OR DELETE ON readiness_calculations FOR EACH ROW EXECUTE FUNCTION prevent_audit_event_mutation();--> statement-breakpoint
CREATE TRIGGER readiness_check_statements_append_only BEFORE UPDATE OR DELETE ON readiness_check_statements FOR EACH ROW EXECUTE FUNCTION prevent_audit_event_mutation();--> statement-breakpoint
CREATE TRIGGER handover_versions_append_only BEFORE UPDATE OR DELETE ON handover_versions FOR EACH ROW EXECUTE FUNCTION prevent_audit_event_mutation();--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_go_live_record_immutability()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	IF TG_OP = 'DELETE' THEN
		RAISE EXCEPTION 'go-live records are append-only' USING ERRCODE = '55000';
	END IF;
	IF OLD.actual_go_live_at IS NOT NULL
		OR NEW.actual_go_live_at IS NULL
		OR NEW.decision NOT IN ('approved', 'approved-with-conditions')
		OR to_jsonb(NEW) - 'actual_go_live_at' IS DISTINCT FROM to_jsonb(OLD) - 'actual_go_live_at'
	THEN
		RAISE EXCEPTION 'only the go-live time of an approved record can be set, once' USING ERRCODE = '55000';
	END IF;
	RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER go_live_records_set_once BEFORE UPDATE OR DELETE ON go_live_records FOR EACH ROW EXECUTE FUNCTION enforce_go_live_record_immutability();
