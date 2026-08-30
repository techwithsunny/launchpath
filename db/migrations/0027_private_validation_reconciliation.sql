ALTER TABLE "migration_previews" DROP CONSTRAINT "migration_previews_counts_non_negative";--> statement-breakpoint
ALTER TABLE "migration_preview_decisions" ADD COLUMN "validation_run_id" text;--> statement-breakpoint
ALTER TABLE "migration_preview_decisions" ADD COLUMN "actor_user_id" text;--> statement-breakpoint
ALTER TABLE "migration_preview_decisions" ADD COLUMN "evidence_digest" varchar(71);--> statement-breakpoint
ALTER TABLE "migration_preview_decisions" ADD COLUMN "eligible_for_simulated_import" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "migration_previews" ADD COLUMN "exception_rows" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "migration_previews" ADD COLUMN "blocking_issue_rows" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "migration_previews" ADD COLUMN "evidence_digest" varchar(71);--> statement-breakpoint
ALTER TABLE "validation_runs" ADD COLUMN "data_upload_id" text;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD COLUMN "upload_checksum" varchar(80);--> statement-breakpoint
ALTER TABLE "validation_runs" ADD COLUMN "upload_record_version" integer;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD COLUMN "target_object_id" text;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD COLUMN "target_schema_version" integer;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD COLUMN "target_schema_record_version" integer;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD COLUMN "mapping_set_version" integer;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD COLUMN "mapping_record_version" integer;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD COLUMN "transform_policy_version" integer;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD COLUMN "configured_limits" jsonb;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD COLUMN "actor_user_id" text;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD COLUMN "completed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD COLUMN "evidence_digest" varchar(71);--> statement-breakpoint
ALTER TABLE "migration_preview_decisions" ADD CONSTRAINT "migration_preview_decisions_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "migration_preview_decisions" ADD CONSTRAINT "migration_preview_decisions_scoped_validation_fk" FOREIGN KEY ("workspace_id","project_id","validation_run_id") REFERENCES "public"."validation_runs"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD CONSTRAINT "validation_runs_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD CONSTRAINT "validation_runs_workspace_project_upload_fk" FOREIGN KEY ("workspace_id","project_id","data_upload_id") REFERENCES "public"."data_uploads"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD CONSTRAINT "validation_runs_workspace_project_target_fk" FOREIGN KEY ("workspace_id","project_id","target_object_id") REFERENCES "public"."target_objects"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "migration_previews" ADD CONSTRAINT "migration_previews_scoped_run_unique" UNIQUE("workspace_id","project_id","id","validation_run_id");--> statement-breakpoint
ALTER TABLE "migration_previews" ADD CONSTRAINT "migration_previews_validation_run_unique" UNIQUE("workspace_id","project_id","validation_run_id");--> statement-breakpoint
ALTER TABLE "migration_preview_decisions" ADD CONSTRAINT "migration_preview_decisions_preview_run_fk" FOREIGN KEY ("workspace_id","project_id","preview_id","validation_run_id") REFERENCES "public"."migration_previews"("workspace_id","project_id","id","validation_run_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "migration_preview_decisions" ADD CONSTRAINT "migration_preview_decisions_statement_not_empty" CHECK (length(btrim("migration_preview_decisions"."statement")) >= 12);--> statement-breakpoint
ALTER TABLE "migration_preview_decisions" ADD CONSTRAINT "migration_preview_decisions_eligibility_approved_only" CHECK ("migration_preview_decisions"."eligible_for_simulated_import" = false or "migration_preview_decisions"."outcome" = 'approved');--> statement-breakpoint
ALTER TABLE "migration_preview_decisions" ADD CONSTRAINT "migration_preview_decisions_evidence_digest_sha256" CHECK ("migration_preview_decisions"."evidence_digest" is null or "migration_preview_decisions"."evidence_digest" ~ '^sha256:[0-9a-f]{64}$');--> statement-breakpoint
ALTER TABLE "migration_preview_decisions" ADD CONSTRAINT "migration_preview_decisions_private_lineage_pair" CHECK (("migration_preview_decisions"."validation_run_id" is null and "migration_preview_decisions"."actor_user_id" is null and "migration_preview_decisions"."evidence_digest" is null) or ("migration_preview_decisions"."validation_run_id" is not null and "migration_preview_decisions"."actor_user_id" is not null and "migration_preview_decisions"."evidence_digest" is not null));--> statement-breakpoint
ALTER TABLE "migration_previews" ADD CONSTRAINT "migration_previews_annotations_bounded" CHECK ("migration_previews"."duplicate_rows" <= "migration_previews"."input_rows" AND "migration_previews"."warning_rows" <= "migration_previews"."input_rows" AND "migration_previews"."exception_rows" <= "migration_previews"."input_rows" AND "migration_previews"."blocking_issue_rows" <= "migration_previews"."rejected_rows");--> statement-breakpoint
ALTER TABLE "migration_previews" ADD CONSTRAINT "migration_previews_evidence_digest_sha256" CHECK ("migration_previews"."evidence_digest" is null or "migration_previews"."evidence_digest" ~ '^sha256:[0-9a-f]{64}$');--> statement-breakpoint
ALTER TABLE "migration_previews" ADD CONSTRAINT "migration_previews_counts_non_negative" CHECK ("migration_previews"."input_rows" >= 0 AND "migration_previews"."accepted_rows" >= 0 AND "migration_previews"."rejected_rows" >= 0 AND "migration_previews"."skipped_rows" >= 0 AND "migration_previews"."duplicate_rows" >= 0 AND "migration_previews"."warning_rows" >= 0 AND "migration_previews"."exception_rows" >= 0 AND "migration_previews"."blocking_issue_rows" >= 0);--> statement-breakpoint
ALTER TABLE "validation_runs" ADD CONSTRAINT "validation_runs_private_lineage_complete" CHECK ("validation_runs"."actor_user_id" is null or ("validation_runs"."data_upload_id" is not null and "validation_runs"."upload_checksum" is not null and "validation_runs"."upload_record_version" > 0 and "validation_runs"."target_object_id" is not null and "validation_runs"."target_schema_version" > 0 and "validation_runs"."target_schema_record_version" > 0 and "validation_runs"."mapping_set_version" > 0 and "validation_runs"."mapping_record_version" > 0 and "validation_runs"."transform_policy_version" > 0 and "validation_runs"."configured_limits" is not null and "validation_runs"."completed_at" is not null and "validation_runs"."evidence_digest" is not null));--> statement-breakpoint
ALTER TABLE "validation_runs" ADD CONSTRAINT "validation_runs_upload_checksum_sha256" CHECK ("validation_runs"."upload_checksum" is null or "validation_runs"."upload_checksum" ~ '^sha256:[0-9a-f]{64}$');--> statement-breakpoint
ALTER TABLE "validation_runs" ADD CONSTRAINT "validation_runs_evidence_digest_sha256" CHECK ("validation_runs"."evidence_digest" is null or "validation_runs"."evidence_digest" ~ '^sha256:[0-9a-f]{64}$');--> statement-breakpoint
ALTER TABLE "validation_runs" ADD CONSTRAINT "validation_runs_completed_after_start" CHECK ("validation_runs"."completed_at" is null or "validation_runs"."completed_at" >= "validation_runs"."executed_at");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION prevent_validation_evidence_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	RAISE EXCEPTION 'validation and reconciliation evidence is immutable';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER validation_runs_immutable BEFORE UPDATE OR DELETE ON validation_runs FOR EACH ROW EXECUTE FUNCTION prevent_validation_evidence_mutation();
--> statement-breakpoint
CREATE TRIGGER validation_rules_immutable BEFORE UPDATE OR DELETE ON validation_rules FOR EACH ROW EXECUTE FUNCTION prevent_validation_evidence_mutation();
--> statement-breakpoint
CREATE TRIGGER validation_issues_immutable BEFORE UPDATE OR DELETE ON validation_issues FOR EACH ROW EXECUTE FUNCTION prevent_validation_evidence_mutation();
--> statement-breakpoint
CREATE TRIGGER migration_previews_immutable BEFORE UPDATE OR DELETE ON migration_previews FOR EACH ROW EXECUTE FUNCTION prevent_validation_evidence_mutation();
--> statement-breakpoint
CREATE TRIGGER migration_preview_decisions_immutable BEFORE UPDATE OR DELETE ON migration_preview_decisions FOR EACH ROW EXECUTE FUNCTION prevent_validation_evidence_mutation();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_private_preview_decision_lineage()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	IF EXISTS (
		SELECT 1
		FROM implementation_projects project
		WHERE project.workspace_id = NEW.workspace_id
			AND project.id = NEW.project_id
			AND project.is_canonical_seed = true
	) THEN
		RETURN NEW;
	END IF;
	IF NEW.validation_run_id IS NULL OR NEW.actor_user_id IS NULL OR NEW.evidence_digest IS NULL THEN
		RAISE EXCEPTION 'private preview decision lineage is required';
	END IF;
	IF NOT EXISTS (
		SELECT 1
		FROM migration_previews preview
		INNER JOIN validation_runs run
			ON run.workspace_id = preview.workspace_id
			AND run.project_id = preview.project_id
			AND run.id = preview.validation_run_id
		WHERE preview.workspace_id = NEW.workspace_id
			AND preview.project_id = NEW.project_id
			AND preview.id = NEW.preview_id
			AND preview.validation_run_id = NEW.validation_run_id
			AND preview.evidence_digest = NEW.evidence_digest
			AND run.evidence_digest = NEW.evidence_digest
	) THEN
		RAISE EXCEPTION 'private preview decision lineage does not match its immutable preview';
	END IF;
	IF NEW.outcome = 'approved' AND (
		NEW.eligible_for_simulated_import = false
		OR EXISTS (
			SELECT 1
			FROM migration_previews preview
			WHERE preview.workspace_id = NEW.workspace_id
				AND preview.project_id = NEW.project_id
				AND preview.id = NEW.preview_id
				AND (
					preview.input_rows <> preview.accepted_rows + preview.rejected_rows + preview.skipped_rows
					OR preview.rejected_rows > 0
					OR preview.blocking_issue_rows > 0
				)
		)
		OR EXISTS (
			SELECT 1
			FROM validation_issues issue
			WHERE issue.workspace_id = NEW.workspace_id
				AND issue.project_id = NEW.project_id
				AND issue.validation_run_id = NEW.validation_run_id
				AND issue.severity IN ('error', 'blocker')
		)
	) THEN
		RAISE EXCEPTION 'private preview with blocking evidence cannot be approved';
	END IF;
	RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER migration_preview_decisions_lineage BEFORE INSERT ON migration_preview_decisions FOR EACH ROW EXECUTE FUNCTION enforce_private_preview_decision_lineage();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_private_validation_issue_redaction()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
	expected_message text;
BEGIN
	IF EXISTS (
		SELECT 1
		FROM implementation_projects project
		WHERE project.workspace_id = NEW.workspace_id
			AND project.id = NEW.project_id
			AND project.is_canonical_seed = true
	) THEN
		RETURN NEW;
	END IF;
	IF EXISTS (
		SELECT 1
		FROM migration_previews preview
		WHERE preview.workspace_id = NEW.workspace_id
			AND preview.project_id = NEW.project_id
			AND preview.validation_run_id = NEW.validation_run_id
	) THEN
		RAISE EXCEPTION 'private validation evidence is already finalized';
	END IF;
	SELECT rule.rule_kind || ' validation failed for ' || rule.field_key || '.'
	INTO expected_message
	FROM validation_rules rule
	WHERE rule.workspace_id = NEW.workspace_id
		AND rule.project_id = NEW.project_id
		AND rule.validation_run_id = NEW.validation_run_id
		AND rule.id = NEW.validation_rule_id;
	IF NEW.safe_preview NOT IN ('[empty]', '[redacted]') OR NEW.message IS DISTINCT FROM expected_message THEN
		RAISE EXCEPTION 'private validation issue evidence must be redacted';
	END IF;
	RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER validation_issues_private_redaction BEFORE INSERT ON validation_issues FOR EACH ROW EXECUTE FUNCTION enforce_private_validation_issue_redaction();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION prevent_finalized_private_validation_rule_append()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	IF EXISTS (
		SELECT 1
		FROM implementation_projects project
		WHERE project.workspace_id = NEW.workspace_id
			AND project.id = NEW.project_id
			AND project.is_canonical_seed = true
	) THEN
		RETURN NEW;
	END IF;
	IF EXISTS (
		SELECT 1
		FROM migration_previews preview
		WHERE preview.workspace_id = NEW.workspace_id
			AND preview.project_id = NEW.project_id
			AND preview.validation_run_id = NEW.validation_run_id
	) THEN
		RAISE EXCEPTION 'private validation evidence is already finalized';
	END IF;
	RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER validation_rules_private_finalized BEFORE INSERT ON validation_rules FOR EACH ROW EXECUTE FUNCTION prevent_finalized_private_validation_rule_append();
