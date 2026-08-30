ALTER TABLE "validation_rules" DROP CONSTRAINT "validation_rules_kind_supported";--> statement-breakpoint
ALTER TABLE "validation_runs" DROP CONSTRAINT "validation_runs_private_lineage_complete";--> statement-breakpoint
ALTER TABLE "target_fields" ADD COLUMN "validation_policy" jsonb DEFAULT '{"version":1,"unique":false,"relationshipRequiredField":null,"notEqualField":null}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "validation_runs" ADD COLUMN "validation_policy_version" integer;--> statement-breakpoint
CREATE INDEX "validation_issues_scoped_run_order_idx" ON "validation_issues" USING btree ("workspace_id","project_id","validation_run_id","row_number","field_key","id");--> statement-breakpoint
CREATE INDEX "validation_runs_workspace_project_order_idx" ON "validation_runs" USING btree ("workspace_id","project_id","executed_at","id");--> statement-breakpoint
ALTER TABLE "validation_rules" ADD CONSTRAINT "validation_rules_kind_supported" CHECK ("validation_rules"."rule_kind" IN ('required','type','format','enum','uniqueness','reference','relationship','business-rule','transform'));--> statement-breakpoint
ALTER TABLE "validation_runs" ADD CONSTRAINT "validation_runs_private_lineage_complete" CHECK ("validation_runs"."actor_user_id" is null or ("validation_runs"."data_upload_id" is not null and "validation_runs"."upload_checksum" is not null and "validation_runs"."upload_record_version" > 0 and "validation_runs"."target_object_id" is not null and "validation_runs"."target_schema_version" > 0 and "validation_runs"."target_schema_record_version" > 0 and "validation_runs"."mapping_set_version" > 0 and "validation_runs"."mapping_record_version" > 0 and "validation_runs"."transform_policy_version" > 0 and "validation_runs"."validation_policy_version" > 0 and "validation_runs"."configured_limits" is not null and "validation_runs"."completed_at" is not null and "validation_runs"."evidence_digest" is not null));
--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_private_validation_run_completeness()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
	configured_max_bytes numeric;
	configured_max_rows numeric;
	configured_max_columns numeric;
	configured_max_rules numeric;
	configured_max_issues numeric;
	configured_preview_issues numeric;
	configured_max_cell_characters numeric;
BEGIN
	IF EXISTS (
		SELECT 1 FROM implementation_projects project
		WHERE project.workspace_id = NEW.workspace_id
			AND project.id = NEW.project_id
			AND project.is_canonical_seed = true
	) THEN
		RETURN NEW;
	END IF;
	IF NEW.actor_user_id IS NULL
		OR NEW.data_upload_id IS NULL
		OR NEW.upload_checksum IS NULL
		OR NEW.upload_record_version IS NULL OR NEW.upload_record_version < 1
		OR NEW.target_object_id IS NULL
		OR NEW.target_schema_version IS NULL OR NEW.target_schema_version < 1
		OR NEW.target_schema_record_version IS NULL OR NEW.target_schema_record_version < 1
		OR NEW.mapping_set_version IS NULL OR NEW.mapping_set_version < 1
		OR NEW.mapping_record_version IS NULL OR NEW.mapping_record_version < 1
		OR NEW.transform_policy_version IS DISTINCT FROM 1
		OR NEW.validation_policy_version IS DISTINCT FROM 1
		OR NEW.validator_version IS DISTINCT FROM 1
		OR NEW.input_rows < 1
		OR NEW.completed_at IS NULL
		OR NEW.evidence_digest IS NULL
	THEN
		RAISE EXCEPTION 'private validation run lineage and bounded policy pins are required';
	END IF;
	IF jsonb_typeof(NEW.configured_limits) IS DISTINCT FROM 'object' THEN
		RAISE EXCEPTION 'private validation configured limits are invalid';
	END IF;
	IF NOT (NEW.configured_limits ?& ARRAY['maxBytes','maxRows','maxColumns','maxRules','maxIssues','previewIssues','maxCellCharacters'])
		OR (SELECT count(*) FROM jsonb_object_keys(NEW.configured_limits)) <> 7
		OR EXISTS (
			SELECT 1
			FROM jsonb_each(NEW.configured_limits) AS entry(key, value)
			WHERE jsonb_typeof(entry.value) <> 'number'
		)
	THEN
		RAISE EXCEPTION 'private validation configured limits are invalid';
	END IF;
	BEGIN
		configured_max_bytes := (NEW.configured_limits ->> 'maxBytes')::numeric;
		configured_max_rows := (NEW.configured_limits ->> 'maxRows')::numeric;
		configured_max_columns := (NEW.configured_limits ->> 'maxColumns')::numeric;
		configured_max_rules := (NEW.configured_limits ->> 'maxRules')::numeric;
		configured_max_issues := (NEW.configured_limits ->> 'maxIssues')::numeric;
		configured_preview_issues := (NEW.configured_limits ->> 'previewIssues')::numeric;
		configured_max_cell_characters := (NEW.configured_limits ->> 'maxCellCharacters')::numeric;
	EXCEPTION WHEN OTHERS THEN
		RAISE EXCEPTION 'private validation configured limits are invalid';
	END;
	IF configured_max_bytes <> trunc(configured_max_bytes)
		OR configured_max_bytes < 1 OR configured_max_bytes > 5242880
		OR configured_max_rows <> trunc(configured_max_rows)
		OR configured_max_rows < 1 OR configured_max_rows > 20000
		OR configured_max_columns <> trunc(configured_max_columns)
		OR configured_max_columns < 1 OR configured_max_columns > 100
		OR configured_max_rules <> trunc(configured_max_rules)
		OR configured_max_rules < 1 OR configured_max_rules > 250
		OR configured_max_issues <> trunc(configured_max_issues)
		OR configured_max_issues < 1 OR configured_max_issues > 20000
		OR configured_preview_issues <> trunc(configured_preview_issues)
		OR configured_preview_issues < 1 OR configured_preview_issues > 20
		OR configured_max_cell_characters <> trunc(configured_max_cell_characters)
		OR configured_max_cell_characters < 1 OR configured_max_cell_characters > 10000
		OR NEW.input_rows > configured_max_rows
	THEN
		RAISE EXCEPTION 'private validation configured limits are invalid';
	END IF;
	RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER validation_runs_private_complete BEFORE INSERT ON validation_runs FOR EACH ROW EXECUTE FUNCTION enforce_private_validation_run_completeness();
