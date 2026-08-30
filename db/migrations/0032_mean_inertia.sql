CREATE EXTENSION IF NOT EXISTS pgcrypto;
--> statement-breakpoint
CREATE TABLE "interim_exports" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"kind" varchar(40) NOT NULL,
	"status" varchar(40) NOT NULL,
	"project_version" integer NOT NULL,
	"format_version" integer NOT NULL,
	"record_limit" integer NOT NULL,
	"byte_limit" integer NOT NULL,
	"record_count" integer NOT NULL,
	"byte_count" integer NOT NULL,
	"safe_filename" varchar(160) NOT NULL,
	"storage_key" varchar(36) NOT NULL,
	"download_reference_digest" varchar(71) NOT NULL,
	"artifact_checksum" varchar(71) NOT NULL,
	"source_snapshot" jsonb NOT NULL,
	"source_digest" varchar(71) NOT NULL,
	"actor_user_id" text NOT NULL,
	"generated_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"delete_requested_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"last_cleanup_attempt_at" timestamp with time zone,
	"cleanup_attempts" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "interim_exports_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "interim_exports_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "interim_exports_download_reference_digest_unique" UNIQUE("download_reference_digest"),
	CONSTRAINT "interim_exports_kind_supported" CHECK ("interim_exports"."kind" IN ('data-evidence','integration-evidence')),
	CONSTRAINT "interim_exports_status_supported" CHECK ("interim_exports"."status" IN ('reserved','available','revoked','delete-pending','deleted','expired','cleanup-failed')),
	CONSTRAINT "interim_exports_limits_pinned" CHECK ("interim_exports"."project_version" > 0 AND "interim_exports"."format_version" = 1 AND "interim_exports"."record_limit" = 500 AND "interim_exports"."byte_limit" = 524288 AND "interim_exports"."record_count" >= 0 AND "interim_exports"."record_count" <= "interim_exports"."record_limit" AND "interim_exports"."byte_count" > 0 AND "interim_exports"."byte_count" <= "interim_exports"."byte_limit"),
	CONSTRAINT "interim_exports_safe_identifiers" CHECK ("interim_exports"."storage_key" ~ '^exp_[0-9a-f]{32}$' AND "interim_exports"."download_reference_digest" ~ '^sha256:[0-9a-f]{64}$' AND "interim_exports"."safe_filename" ~ '^launchpath-fictional-(data-evidence|integration-evidence)-[0-9]{8}T[0-9]{6}Z[.]csv$'),
	CONSTRAINT "interim_exports_digests_sha256" CHECK ("interim_exports"."artifact_checksum" ~ '^sha256:[0-9a-f]{64}$' AND "interim_exports"."source_digest" ~ '^sha256:[0-9a-f]{64}$'),
	CONSTRAINT "interim_exports_lifecycle_times" CHECK ("interim_exports"."expires_at" > "interim_exports"."generated_at" AND ("interim_exports"."status" NOT IN ('reserved','available') OR ("interim_exports"."revoked_at" IS NULL AND "interim_exports"."delete_requested_at" IS NULL AND "interim_exports"."deleted_at" IS NULL)) AND ("interim_exports"."status" <> 'revoked' OR "interim_exports"."revoked_at" IS NOT NULL) AND ("interim_exports"."status" NOT IN ('delete-pending','cleanup-failed') OR "interim_exports"."delete_requested_at" IS NOT NULL) AND ("interim_exports"."status" NOT IN ('deleted','expired') OR "interim_exports"."deleted_at" IS NOT NULL)),
	CONSTRAINT "interim_exports_version_positive" CHECK ("interim_exports"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "simulated_import_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"preview_id" text NOT NULL,
	"decision_id" text NOT NULL,
	"validation_run_id" text NOT NULL,
	"data_upload_id" text NOT NULL,
	"upload_checksum" varchar(71) NOT NULL,
	"upload_record_version" integer NOT NULL,
	"target_object_id" text NOT NULL,
	"target_schema_version" integer NOT NULL,
	"target_schema_record_version" integer NOT NULL,
	"mapping_set_id" text NOT NULL,
	"mapping_set_version" integer NOT NULL,
	"mapping_record_version" integer NOT NULL,
	"transform_policy_version" integer NOT NULL,
	"validation_policy_version" integer NOT NULL,
	"validator_version" integer NOT NULL,
	"configured_limits" jsonb NOT NULL,
	"input_rows" integer NOT NULL,
	"simulated_rows" integer NOT NULL,
	"skipped_rows" integer NOT NULL,
	"policy_version" integer NOT NULL,
	"result_version" integer NOT NULL,
	"outcome" varchar(30) NOT NULL,
	"evidence_digest" varchar(71) NOT NULL,
	"actor_user_id" text NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "simulated_import_runs_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "simulated_import_runs_preview_unique" UNIQUE("preview_id"),
	CONSTRAINT "simulated_import_runs_decision_unique" UNIQUE("decision_id"),
	CONSTRAINT "simulated_import_runs_versions_pinned" CHECK ("simulated_import_runs"."upload_record_version" > 0 AND "simulated_import_runs"."target_schema_version" > 0 AND "simulated_import_runs"."target_schema_record_version" > 0 AND "simulated_import_runs"."mapping_set_version" > 0 AND "simulated_import_runs"."mapping_record_version" > 0 AND "simulated_import_runs"."transform_policy_version" = 1 AND "simulated_import_runs"."validation_policy_version" = 1 AND "simulated_import_runs"."validator_version" = 1 AND "simulated_import_runs"."policy_version" = 1 AND "simulated_import_runs"."result_version" = 1),
	CONSTRAINT "simulated_import_runs_counts_balanced" CHECK ("simulated_import_runs"."input_rows" >= 0 AND "simulated_import_runs"."simulated_rows" >= 0 AND "simulated_import_runs"."skipped_rows" >= 0 AND "simulated_import_runs"."input_rows" = "simulated_import_runs"."simulated_rows" + "simulated_import_runs"."skipped_rows"),
	CONSTRAINT "simulated_import_runs_digests_sha256" CHECK ("simulated_import_runs"."upload_checksum" ~ '^sha256:[0-9a-f]{64}$' AND "simulated_import_runs"."evidence_digest" ~ '^sha256:[0-9a-f]{64}$'),
	CONSTRAINT "simulated_import_runs_completed_only" CHECK ("simulated_import_runs"."outcome" = 'completed' AND "simulated_import_runs"."completed_at" >= "simulated_import_runs"."started_at")
);
--> statement-breakpoint
ALTER TABLE "interim_exports" ADD CONSTRAINT "interim_exports_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interim_exports" ADD CONSTRAINT "interim_exports_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulated_import_runs" ADD CONSTRAINT "simulated_import_runs_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "migration_preview_decisions" ADD CONSTRAINT "migration_preview_decisions_scoped_id_unique" UNIQUE("workspace_id","project_id","id");--> statement-breakpoint
ALTER TABLE "simulated_import_runs" ADD CONSTRAINT "simulated_import_runs_scoped_decision_fk" FOREIGN KEY ("workspace_id","project_id","decision_id") REFERENCES "public"."migration_preview_decisions"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulated_import_runs" ADD CONSTRAINT "simulated_import_runs_scoped_preview_fk" FOREIGN KEY ("workspace_id","project_id","preview_id") REFERENCES "public"."migration_previews"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulated_import_runs" ADD CONSTRAINT "simulated_import_runs_scoped_validation_fk" FOREIGN KEY ("workspace_id","project_id","validation_run_id") REFERENCES "public"."validation_runs"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "interim_exports_scope_order_idx" ON "interim_exports" USING btree ("workspace_id","project_id","generated_at","id");--> statement-breakpoint
CREATE INDEX "interim_exports_rate_idx" ON "interim_exports" USING btree ("workspace_id","actor_user_id","generated_at");--> statement-breakpoint
CREATE INDEX "interim_exports_cleanup_queue_idx" ON "interim_exports" USING btree ("status","expires_at","last_cleanup_attempt_at");--> statement-breakpoint
CREATE INDEX "simulated_import_runs_scope_order_idx" ON "simulated_import_runs" USING btree ("workspace_id","project_id","completed_at","id");--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_simulated_import_evidence()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
	decision migration_preview_decisions%ROWTYPE;
	preview migration_previews%ROWTYPE;
	run validation_runs%ROWTYPE;
	upload data_uploads%ROWTYPE;
	mapping mapping_sets%ROWTYPE;
	target target_objects%ROWTYPE;
BEGIN
	PERFORM 1 FROM implementation_projects project
	WHERE project.workspace_id = NEW.workspace_id
		AND project.id = NEW.project_id
		AND project.is_canonical_seed = false
	FOR UPDATE;
	IF NOT FOUND THEN
		RAISE EXCEPTION 'simulated imports require a scoped private project';
	END IF;

	SELECT * INTO decision FROM migration_preview_decisions
	WHERE workspace_id = NEW.workspace_id AND project_id = NEW.project_id AND id = NEW.decision_id;
	SELECT * INTO preview FROM migration_previews
	WHERE workspace_id = NEW.workspace_id AND project_id = NEW.project_id AND id = NEW.preview_id;
	SELECT * INTO run FROM validation_runs
	WHERE workspace_id = NEW.workspace_id AND project_id = NEW.project_id AND id = NEW.validation_run_id;
	IF decision.id IS NULL OR preview.id IS NULL OR run.id IS NULL
		OR decision.preview_id <> preview.id
		OR decision.validation_run_id <> run.id
		OR preview.validation_run_id <> run.id
		OR decision.outcome <> 'approved'
		OR decision.eligible_for_simulated_import <> true
		OR decision.evidence_digest IS DISTINCT FROM run.evidence_digest
		OR preview.evidence_digest IS DISTINCT FROM run.evidence_digest
		OR decision.evidence ->> 'validationRunId' IS DISTINCT FROM run.id
		OR decision.evidence ->> 'evidenceDigest' IS DISTINCT FROM run.evidence_digest
		OR jsonb_typeof(decision.evidence -> 'pins') <> 'object'
		OR (SELECT count(*) FROM jsonb_object_keys(decision.evidence -> 'pins')) <> 13
		OR NOT (decision.evidence -> 'pins') ?& ARRAY[
			'uploadId','uploadChecksum','uploadVersion','targetSchemaId',
			'targetSchemaVersion','targetSchemaRecordVersion','mappingSetId',
			'mappingVersion','mappingRecordVersion','transformPolicyVersion',
			'validationPolicyVersion','validatorVersion','limits'
		]
		OR decision.evidence -> 'pins' ->> 'uploadId' IS DISTINCT FROM run.data_upload_id
		OR decision.evidence -> 'pins' ->> 'uploadChecksum' IS DISTINCT FROM run.upload_checksum
		OR (decision.evidence -> 'pins' ->> 'uploadVersion')::integer IS DISTINCT FROM run.upload_record_version
		OR decision.evidence -> 'pins' ->> 'targetSchemaId' IS DISTINCT FROM run.target_object_id
		OR (decision.evidence -> 'pins' ->> 'targetSchemaVersion')::integer IS DISTINCT FROM run.target_schema_version
		OR (decision.evidence -> 'pins' ->> 'targetSchemaRecordVersion')::integer IS DISTINCT FROM run.target_schema_record_version
		OR decision.evidence -> 'pins' ->> 'mappingSetId' IS DISTINCT FROM run.mapping_set_id
		OR (decision.evidence -> 'pins' ->> 'mappingVersion')::integer IS DISTINCT FROM run.mapping_set_version
		OR (decision.evidence -> 'pins' ->> 'mappingRecordVersion')::integer IS DISTINCT FROM run.mapping_record_version
		OR (decision.evidence -> 'pins' ->> 'transformPolicyVersion')::integer IS DISTINCT FROM run.transform_policy_version
		OR (decision.evidence -> 'pins' ->> 'validationPolicyVersion')::integer IS DISTINCT FROM run.validation_policy_version
		OR (decision.evidence -> 'pins' ->> 'validatorVersion')::integer IS DISTINCT FROM run.validator_version
		OR decision.evidence -> 'pins' -> 'limits' IS DISTINCT FROM run.configured_limits
		OR preview.source_checksum IS DISTINCT FROM run.upload_checksum
		OR preview.target_schema_version IS DISTINCT FROM run.target_schema_version
		OR preview.mapping_set_version IS DISTINCT FROM run.mapping_set_version
		OR preview.validator_version IS DISTINCT FROM run.validator_version
	THEN
		RAISE EXCEPTION 'simulated import approval evidence is invalid';
	END IF;
	IF preview.input_rows <> preview.accepted_rows + preview.rejected_rows + preview.skipped_rows
		OR preview.rejected_rows <> 0 OR preview.blocking_issue_rows <> 0
		OR EXISTS (
			SELECT 1 FROM validation_issues issue
			WHERE issue.workspace_id = NEW.workspace_id
				AND issue.project_id = NEW.project_id
				AND issue.validation_run_id = run.id
				AND issue.severity IN ('error','blocker')
		)
	THEN
		RAISE EXCEPTION 'simulated import reconciliation is not balanced and clear';
	END IF;

	SELECT * INTO upload FROM data_uploads
	WHERE workspace_id = NEW.workspace_id AND project_id = NEW.project_id AND id = run.data_upload_id
	FOR UPDATE;
	SELECT * INTO mapping FROM mapping_sets
	WHERE workspace_id = NEW.workspace_id AND project_id = NEW.project_id AND id = run.mapping_set_id
	FOR UPDATE;
	SELECT * INTO target FROM target_objects
	WHERE workspace_id = NEW.workspace_id AND project_id = NEW.project_id AND id = run.target_object_id
	FOR UPDATE;
	IF upload.id IS NULL OR mapping.id IS NULL OR target.id IS NULL
		OR upload.status <> 'validated' OR upload.expires_at <= CURRENT_TIMESTAMP
		OR upload.checksum IS DISTINCT FROM run.upload_checksum
		OR upload.version IS DISTINCT FROM run.upload_record_version
		OR mapping.status <> 'published'
		OR mapping.version IS DISTINCT FROM run.mapping_record_version
		OR mapping.version_number IS DISTINCT FROM run.mapping_set_version
		OR mapping.data_upload_id IS DISTINCT FROM run.data_upload_id
		OR mapping.target_object_id IS DISTINCT FROM run.target_object_id
		OR mapping.upload_checksum IS DISTINCT FROM run.upload_checksum
		OR target.status <> 'published'
		OR target.version IS DISTINCT FROM run.target_schema_record_version
		OR target.version_number IS DISTINCT FROM run.target_schema_version
		OR EXISTS (
			SELECT 1 FROM validation_runs newer
			WHERE newer.workspace_id = NEW.workspace_id
				AND newer.project_id = NEW.project_id
				AND newer.mapping_set_id = run.mapping_set_id
				AND (
					newer.executed_at > run.executed_at
					OR (newer.executed_at = run.executed_at AND newer.id <> run.id)
				)
		)
	THEN
		RAISE EXCEPTION 'simulated import evidence is stale or superseded';
	END IF;
	IF NEW.data_upload_id <> run.data_upload_id
		OR NEW.upload_checksum <> run.upload_checksum
		OR NEW.upload_record_version <> run.upload_record_version
		OR NEW.target_object_id <> run.target_object_id
		OR NEW.target_schema_version <> run.target_schema_version
		OR NEW.target_schema_record_version <> run.target_schema_record_version
		OR NEW.mapping_set_id <> run.mapping_set_id
		OR NEW.mapping_set_version <> run.mapping_set_version
		OR NEW.mapping_record_version <> run.mapping_record_version
		OR NEW.transform_policy_version <> run.transform_policy_version
		OR NEW.validation_policy_version <> run.validation_policy_version
		OR NEW.validator_version <> run.validator_version
		OR NEW.configured_limits IS DISTINCT FROM run.configured_limits
		OR NEW.input_rows <> preview.input_rows
		OR NEW.simulated_rows <> preview.accepted_rows
		OR NEW.skipped_rows <> preview.skipped_rows
	THEN
		RAISE EXCEPTION 'simulated import pins do not match exact evidence';
	END IF;
	RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER simulated_import_runs_exact_evidence BEFORE INSERT ON simulated_import_runs FOR EACH ROW EXECUTE FUNCTION enforce_simulated_import_evidence();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION prevent_simulated_import_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	RAISE EXCEPTION 'simulated import runs are immutable';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER simulated_import_runs_immutable BEFORE UPDATE OR DELETE ON simulated_import_runs FOR EACH ROW EXECUTE FUNCTION prevent_simulated_import_mutation();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_interim_export_boundary()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
	project implementation_projects%ROWTYPE;
	evidence_item jsonb;
	run_digest jsonb;
BEGIN
	IF TG_OP = 'INSERT' THEN
		PERFORM 1 FROM workspaces workspace
		WHERE workspace.id = NEW.workspace_id
		FOR UPDATE;
		IF NOT FOUND THEN
			RAISE EXCEPTION 'interim exports require a current workspace';
		END IF;
		SELECT * INTO project FROM implementation_projects
		WHERE workspace_id = NEW.workspace_id AND id = NEW.project_id
		FOR UPDATE;
		IF project.id IS NULL OR project.is_canonical_seed OR NEW.project_version <> project.version THEN
			RAISE EXCEPTION 'interim exports require the current scoped private project';
		END IF;
		IF NEW.status <> 'reserved' OR NEW.version <> 1 THEN
			RAISE EXCEPTION 'interim exports must begin as a durable reservation';
		END IF;
		IF NEW.expires_at <> NEW.generated_at + interval '15 minutes' THEN
			RAISE EXCEPTION 'interim export expiry must use the fixed retention period';
		END IF;
		IF (
			SELECT count(*) FROM interim_exports record
			WHERE record.workspace_id = NEW.workspace_id
				AND record.actor_user_id = NEW.actor_user_id
				AND record.generated_at >= NEW.generated_at - interval '1 hour'
		) >= 10 THEN
			RAISE EXCEPTION 'interim export rate limit exceeded';
		END IF;
		IF jsonb_typeof(NEW.source_snapshot) <> 'object'
			OR (SELECT count(*) FROM jsonb_object_keys(NEW.source_snapshot)) <> 3
			OR NOT NEW.source_snapshot ?& ARRAY['kind','projectVersion','evidence']
			OR NEW.source_snapshot ->> 'kind' <> NEW.kind
			OR (NEW.source_snapshot ->> 'projectVersion')::integer <> NEW.project_version
			OR jsonb_typeof(NEW.source_snapshot -> 'evidence') <> 'array'
			OR jsonb_array_length(NEW.source_snapshot -> 'evidence') > 500
			OR NEW.source_digest <> 'sha256:' || encode(
				digest(convert_to(NEW.source_snapshot::text, 'UTF8'), 'sha256'),
				'hex'
			)
			OR (
				NEW.kind = 'data-evidence'
				AND (
					NEW.record_count <> jsonb_array_length(NEW.source_snapshot -> 'evidence')
					OR jsonb_array_length(NEW.source_snapshot -> 'evidence') <> (
						SELECT count(*)
						FROM (
							SELECT imported.id
							FROM simulated_import_runs imported
							WHERE imported.workspace_id = NEW.workspace_id
								AND imported.project_id = NEW.project_id
								AND imported.outcome = 'completed'
							ORDER BY imported.completed_at DESC, imported.id DESC
							LIMIT 500
						) exact_imports
					)
					OR (
						SELECT count(*) <> count(DISTINCT item.value ->> 0)
						FROM jsonb_array_elements(NEW.source_snapshot -> 'evidence') item(value)
					)
					OR EXISTS (
						SELECT 1
						FROM (
							SELECT imported.id, imported.evidence_digest, imported.result_version
							FROM simulated_import_runs imported
							WHERE imported.workspace_id = NEW.workspace_id
								AND imported.project_id = NEW.project_id
								AND imported.outcome = 'completed'
							ORDER BY imported.completed_at DESC, imported.id DESC
							LIMIT 500
						) exact_import
						WHERE NOT EXISTS (
							SELECT 1
							FROM jsonb_array_elements(NEW.source_snapshot -> 'evidence') pinned(value)
							WHERE pinned.value ->> 0 = exact_import.id
								AND pinned.value ->> 1 = exact_import.evidence_digest
								AND (pinned.value ->> 2)::integer = exact_import.result_version
						)
					)
				)
			)
			OR (
				NEW.kind = 'integration-evidence'
				AND (
					NEW.record_count <> jsonb_array_length(NEW.source_snapshot -> 'evidence') * 10
					OR jsonb_array_length(NEW.source_snapshot -> 'evidence') <> (
						SELECT count(*) FROM private_integration_plans plan
						WHERE plan.workspace_id = NEW.workspace_id
							AND plan.project_id = NEW.project_id
					)
					OR (
						SELECT count(*) <> count(DISTINCT item.value ->> 0)
						FROM jsonb_array_elements(NEW.source_snapshot -> 'evidence') item(value)
					)
				)
			)
		THEN
			RAISE EXCEPTION 'interim export source manifest is invalid or unsafe';
		END IF;
		FOR evidence_item IN SELECT value FROM jsonb_array_elements(NEW.source_snapshot -> 'evidence')
		LOOP
			IF NEW.kind = 'data-evidence' AND (
				jsonb_typeof(evidence_item) <> 'array'
				OR jsonb_array_length(evidence_item) <> 3
				OR length(evidence_item ->> 0) NOT BETWEEN 1 AND 240
				OR (evidence_item ->> 0) !~ '^[A-Za-z0-9:_-]+$'
				OR (evidence_item ->> 1) !~ '^sha256:[0-9a-f]{64}$'
				OR jsonb_typeof(evidence_item -> 2) <> 'number'
				OR (evidence_item ->> 2)::integer <> 1
				OR NOT EXISTS (
					SELECT 1 FROM simulated_import_runs imported
					WHERE imported.workspace_id = NEW.workspace_id
						AND imported.project_id = NEW.project_id
						AND imported.id = evidence_item ->> 0
						AND imported.evidence_digest = evidence_item ->> 1
						AND imported.result_version = (evidence_item ->> 2)::integer
						AND imported.outcome = 'completed'
				)
			) THEN
				RAISE EXCEPTION 'interim data export source pins are invalid';
			END IF;
			IF NEW.kind = 'integration-evidence' THEN
				IF jsonb_typeof(evidence_item) <> 'array'
					OR jsonb_array_length(evidence_item) <> 4
					OR length(evidence_item ->> 0) NOT BETWEEN 1 AND 240
					OR (evidence_item ->> 0) !~ '^[A-Za-z0-9:_-]+$'
					OR jsonb_typeof(evidence_item -> 1) <> 'number'
					OR (evidence_item ->> 1)::integer < 1
					OR (evidence_item ->> 2) !~ '^sha256:[0-9a-f]{64}$'
					OR jsonb_typeof(evidence_item -> 3) <> 'array'
					OR jsonb_array_length(evidence_item -> 3) > 10
					OR (
						SELECT count(*) <> count(DISTINCT run.value ->> 0)
						FROM jsonb_array_elements(evidence_item -> 3) run(value)
					)
					OR NOT EXISTS (
						SELECT 1
						FROM private_integration_plans plan
						INNER JOIN private_integration_plan_versions version
							ON version.workspace_id = plan.workspace_id
							AND version.project_id = plan.project_id
							AND version.integration_id = plan.id
							AND version.version_number = plan.version
						WHERE plan.workspace_id = NEW.workspace_id
							AND plan.project_id = NEW.project_id
							AND plan.id = evidence_item ->> 0
							AND plan.version = (evidence_item ->> 1)::integer
							AND version.snapshot_digest = evidence_item ->> 2
					)
					OR EXISTS (
						SELECT 1
						FROM private_integration_test_runs candidate
						INNER JOIN private_integration_plans plan
							ON plan.workspace_id = candidate.workspace_id
							AND plan.project_id = candidate.project_id
							AND plan.id = candidate.integration_id
						WHERE candidate.workspace_id = NEW.workspace_id
							AND candidate.project_id = NEW.project_id
							AND candidate.integration_id = evidence_item ->> 0
							AND candidate.integration_plan_version = plan.version
							AND candidate.fixture_version = plan.fixture_version
							AND candidate.check_policy_version = plan.check_policy_version
							AND candidate.runner_version = plan.runner_version
							AND NOT EXISTS (
								SELECT 1 FROM private_integration_test_runs newer
								WHERE newer.workspace_id = candidate.workspace_id
									AND newer.project_id = candidate.project_id
									AND newer.integration_id = candidate.integration_id
									AND newer.integration_plan_version = candidate.integration_plan_version
									AND newer.fixture_version = candidate.fixture_version
									AND newer.check_policy_version = candidate.check_policy_version
									AND newer.runner_version = candidate.runner_version
									AND newer.check_type = candidate.check_type
									AND (
										newer.executed_at > candidate.executed_at
										OR (newer.executed_at = candidate.executed_at AND newer.id > candidate.id)
									)
							)
							AND NOT EXISTS (
								SELECT 1 FROM jsonb_array_elements(evidence_item -> 3) pinned(value)
								WHERE pinned.value ->> 0 = candidate.id
							)
					)
				THEN
					RAISE EXCEPTION 'interim integration export source pins are invalid';
				END IF;
				FOR run_digest IN SELECT value FROM jsonb_array_elements(evidence_item -> 3)
				LOOP
					IF jsonb_typeof(run_digest) <> 'array'
						OR jsonb_array_length(run_digest) <> 8
						OR length(run_digest ->> 0) NOT BETWEEN 1 AND 240
						OR (run_digest ->> 0) !~ '^[A-Za-z0-9:_-]+$'
						OR (run_digest ->> 1) !~ '^sha256:[0-9a-f]{64}$'
						OR jsonb_typeof(run_digest -> 2) <> 'number'
						OR jsonb_typeof(run_digest -> 3) <> 'number'
						OR jsonb_typeof(run_digest -> 4) <> 'number'
						OR jsonb_typeof(run_digest -> 5) <> 'number'
						OR (run_digest ->> 6) NOT IN (
							'connectivity','authentication-contract','schema','happy-path',
							'malformed-payload','timeout','retry','duplicate-delivery',
							'rate-limit','signature-failure'
						)
						OR (run_digest ->> 7) NOT IN ('passed','failed')
						OR NOT EXISTS (
							SELECT 1
							FROM private_integration_test_runs run
							INNER JOIN private_integration_plans plan
								ON plan.workspace_id = run.workspace_id
								AND plan.project_id = run.project_id
								AND plan.id = run.integration_id
							WHERE run.workspace_id = NEW.workspace_id
								AND run.project_id = NEW.project_id
								AND run.integration_id = evidence_item ->> 0
								AND run.id = run_digest ->> 0
								AND run.evidence_digest = run_digest ->> 1
								AND run.integration_plan_version = (run_digest ->> 2)::integer
								AND run.fixture_version = (run_digest ->> 3)::integer
								AND run.check_policy_version = (run_digest ->> 4)::integer
								AND run.runner_version = (run_digest ->> 5)::integer
								AND run.check_type = run_digest ->> 6
								AND run.outcome = run_digest ->> 7
								AND run.integration_plan_version = (evidence_item ->> 1)::integer
								AND run.integration_plan_version = plan.version
								AND run.fixture_version = plan.fixture_version
								AND run.check_policy_version = plan.check_policy_version
								AND run.runner_version = plan.runner_version
								AND NOT EXISTS (
									SELECT 1 FROM private_integration_test_runs newer
									WHERE newer.workspace_id = run.workspace_id
										AND newer.project_id = run.project_id
										AND newer.integration_id = run.integration_id
										AND newer.integration_plan_version = run.integration_plan_version
										AND newer.fixture_version = run.fixture_version
										AND newer.check_policy_version = run.check_policy_version
										AND newer.runner_version = run.runner_version
										AND newer.check_type = run.check_type
										AND (
											newer.executed_at > run.executed_at
											OR (newer.executed_at = run.executed_at AND newer.id > run.id)
										)
								)
						)
					THEN
						RAISE EXCEPTION 'interim integration export run pins are invalid';
					END IF;
				END LOOP;
			END IF;
		END LOOP;
		RETURN NEW;
	END IF;

	IF NEW.workspace_id <> OLD.workspace_id OR NEW.project_id <> OLD.project_id
		OR NEW.kind <> OLD.kind OR NEW.project_version <> OLD.project_version
		OR NEW.format_version <> OLD.format_version OR NEW.record_limit <> OLD.record_limit
		OR NEW.byte_limit <> OLD.byte_limit OR NEW.record_count <> OLD.record_count
		OR NEW.byte_count <> OLD.byte_count OR NEW.safe_filename <> OLD.safe_filename
		OR NEW.storage_key <> OLD.storage_key
		OR NEW.download_reference_digest <> OLD.download_reference_digest
		OR NEW.artifact_checksum <> OLD.artifact_checksum
		OR NEW.source_snapshot IS DISTINCT FROM OLD.source_snapshot
		OR NEW.source_digest <> OLD.source_digest OR NEW.actor_user_id <> OLD.actor_user_id
		OR NEW.generated_at <> OLD.generated_at OR NEW.expires_at <> OLD.expires_at
		OR NEW.created_at <> OLD.created_at OR NEW.version <> OLD.version + 1
	THEN
		RAISE EXCEPTION 'interim export immutable evidence cannot change';
	END IF;
	IF NOT (
		(OLD.status = 'reserved' AND NEW.status IN ('available','deleted','expired','cleanup-failed'))
		OR (OLD.status = 'available' AND NEW.status IN ('revoked','delete-pending','expired','cleanup-failed'))
		OR (OLD.status = 'revoked' AND NEW.status IN ('revoked','cleanup-failed'))
		OR (OLD.status IN ('delete-pending','cleanup-failed') AND NEW.status IN ('deleted','expired','revoked','cleanup-failed'))
	) THEN
		RAISE EXCEPTION 'interim export lifecycle transition is invalid';
	END IF;
	RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER interim_exports_safe_lifecycle BEFORE INSERT OR UPDATE ON interim_exports FOR EACH ROW EXECUTE FUNCTION enforce_interim_export_boundary();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION prevent_interim_export_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	RAISE EXCEPTION 'interim export lifecycle rows use tombstones';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER interim_exports_no_delete BEFORE DELETE ON interim_exports FOR EACH ROW EXECUTE FUNCTION prevent_interim_export_delete();
