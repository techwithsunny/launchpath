CREATE TABLE "private_integration_plan_versions" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"integration_id" text NOT NULL,
	"version_number" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"snapshot_digest" varchar(71) NOT NULL,
	"created_by_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "private_integration_versions_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "private_integration_versions_number_unique" UNIQUE("workspace_id","project_id","integration_id","version_number"),
	CONSTRAINT "private_integration_versions_number_positive" CHECK ("private_integration_plan_versions"."version_number" > 0),
	CONSTRAINT "private_integration_versions_digest_sha256" CHECK ("private_integration_plan_versions"."snapshot_digest" ~ '^sha256:[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "private_integration_plans" DROP CONSTRAINT "private_integration_plans_versions_supported";--> statement-breakpoint
ALTER TABLE "private_integration_test_runs" DROP CONSTRAINT "private_integration_runs_scoped_plan_fk";
--> statement-breakpoint
ALTER TABLE "private_integration_plan_versions" ADD CONSTRAINT "private_integration_plan_versions_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "private_integration_plan_versions" ADD CONSTRAINT "private_integration_versions_scoped_plan_fk" FOREIGN KEY ("workspace_id","project_id","integration_id") REFERENCES "public"."private_integration_plans"("workspace_id","project_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "private_integration_versions_plan_order_idx" ON "private_integration_plan_versions" USING btree ("workspace_id","project_id","integration_id","version_number");--> statement-breakpoint
ALTER TABLE "private_integration_test_runs" ADD CONSTRAINT "private_integration_runs_scoped_plan_version_fk" FOREIGN KEY ("workspace_id","project_id","integration_id","integration_plan_version") REFERENCES "public"."private_integration_plan_versions"("workspace_id","project_id","integration_id","version_number") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "private_integration_runs_current_evidence_idx" ON "private_integration_test_runs" USING btree ("workspace_id","project_id","integration_id","integration_plan_version","fixture_version","check_policy_version","runner_version","check_type","executed_at","id");--> statement-breakpoint
ALTER TABLE "private_integration_plans" ADD CONSTRAINT "private_integration_plans_versions_supported" CHECK ("private_integration_plans"."fixture_version" = 1 AND "private_integration_plans"."check_policy_version" = 1 AND "private_integration_plans"."runner_version" = 1 AND "private_integration_plans"."version" > 0);--> statement-breakpoint
ALTER TABLE "private_integration_test_runs" ADD CONSTRAINT "private_integration_runs_attempts_exact" CHECK (("private_integration_test_runs"."check_type" = 'retry' AND "private_integration_test_runs"."attempts" BETWEEN 2 AND 3) OR ("private_integration_test_runs"."check_type" = 'duplicate-delivery' AND "private_integration_test_runs"."attempts" = 2) OR ("private_integration_test_runs"."check_type" NOT IN ('retry','duplicate-delivery') AND "private_integration_test_runs"."attempts" = 1));--> statement-breakpoint
ALTER TABLE "private_integration_test_runs" ADD CONSTRAINT "private_integration_runs_evidence_code_safe" CHECK ("private_integration_test_runs"."evidence_code" ~ '^fixture-v(1|2):(connectivity|authentication-contract|schema|happy-path|malformed-payload|timeout|retry|duplicate-delivery|rate-limit|signature-failure):(matched|mismatch)$');
--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_private_integration_plan_version_boundary()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
	head private_integration_plans%ROWTYPE;
	scope_value jsonb;
BEGIN
	SELECT * INTO head
	FROM private_integration_plans
	WHERE workspace_id = NEW.workspace_id
		AND project_id = NEW.project_id
		AND id = NEW.integration_id;
	IF NOT FOUND OR NEW.version_number NOT IN (head.version, head.version + 1) THEN
		RAISE EXCEPTION 'private integration plan version does not follow its scoped head';
	END IF;
	IF jsonb_typeof(NEW.snapshot) <> 'object'
		OR (SELECT count(*) FROM jsonb_object_keys(NEW.snapshot)) <> 20
		OR NOT NEW.snapshot ?& ARRAY[
			'name','integrationType','critical','businessPurpose','owner','dependency',
			'environment','authenticationMethod','requiredScopes','endpoint',
			'payloadSchema','retries','timeoutMs','idempotencyExpectation','rateLimit',
			'monitoringOwner','rollbackPlan','fixtureVersion','checkPolicyVersion','runnerVersion'
		]
		OR jsonb_typeof(NEW.snapshot -> 'critical') <> 'boolean'
		OR jsonb_typeof(NEW.snapshot -> 'requiredScopes') <> 'array'
		OR jsonb_typeof(NEW.snapshot -> 'timeoutMs') <> 'number'
		OR jsonb_typeof(NEW.snapshot -> 'fixtureVersion') <> 'number'
		OR jsonb_typeof(NEW.snapshot -> 'checkPolicyVersion') <> 'number'
		OR jsonb_typeof(NEW.snapshot -> 'runnerVersion') <> 'number'
		OR (NEW.snapshot ->> 'fixtureVersion')::integer NOT IN (1,2)
		OR (NEW.snapshot ->> 'checkPolicyVersion')::integer <> 1
		OR (NEW.snapshot ->> 'runnerVersion')::integer <> 1
		OR (NEW.snapshot ->> 'timeoutMs')::integer NOT BETWEEN 100 AND 120000
	THEN
		RAISE EXCEPTION 'private integration plan version snapshot is malformed';
	END IF;
	IF NOT private_integration_endpoint_is_safe(NEW.snapshot ->> 'endpoint')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'name')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'businessPurpose')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'owner')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'dependency')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'environment')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'authenticationMethod')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'endpoint')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'payloadSchema')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'retries')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'idempotencyExpectation')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'rateLimit')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'monitoringOwner')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'rollbackPlan')
	THEN
		RAISE EXCEPTION 'private integration plan version snapshot is unsafe';
	END IF;
	FOR scope_value IN SELECT value FROM jsonb_array_elements(NEW.snapshot -> 'requiredScopes')
	LOOP
		IF jsonb_typeof(scope_value) <> 'string'
			OR length(scope_value #>> '{}') NOT BETWEEN 1 AND 120
			OR NOT private_integration_metadata_is_safe(scope_value #>> '{}')
		THEN
			RAISE EXCEPTION 'private integration plan version scopes are unsafe';
		END IF;
	END LOOP;
	RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER private_integration_plan_versions_safe_boundary BEFORE INSERT ON private_integration_plan_versions FOR EACH ROW EXECUTE FUNCTION enforce_private_integration_plan_version_boundary();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION prevent_private_integration_plan_version_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	RAISE EXCEPTION 'private integration plan versions are immutable';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER private_integration_plan_versions_immutable BEFORE UPDATE OR DELETE ON private_integration_plan_versions FOR EACH ROW EXECUTE FUNCTION prevent_private_integration_plan_version_mutation();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION require_private_integration_head_version()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	IF NEW.version <> OLD.version AND NOT EXISTS (
		SELECT 1 FROM private_integration_plan_versions version
		WHERE version.workspace_id = NEW.workspace_id
			AND version.project_id = NEW.project_id
			AND version.integration_id = NEW.id
			AND version.version_number = NEW.version
	) THEN
		RAISE EXCEPTION 'private integration head requires an immutable plan version';
	END IF;
	RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER private_integration_head_requires_version BEFORE UPDATE ON private_integration_plans FOR EACH ROW EXECUTE FUNCTION require_private_integration_head_version();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_private_integration_run_pins()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	IF NOT EXISTS (
		SELECT 1
		FROM private_integration_plan_versions version
		JOIN private_integration_plans plan
			ON plan.workspace_id = version.workspace_id
			AND plan.project_id = version.project_id
			AND plan.id = version.integration_id
		JOIN implementation_projects project
			ON project.workspace_id = plan.workspace_id
			AND project.id = plan.project_id
		WHERE version.workspace_id = NEW.workspace_id
			AND version.project_id = NEW.project_id
			AND version.integration_id = NEW.integration_id
			AND version.version_number = NEW.integration_plan_version
			AND (version.snapshot ->> 'fixtureVersion')::integer = NEW.fixture_version
			AND (version.snapshot ->> 'checkPolicyVersion')::integer = NEW.check_policy_version
			AND (version.snapshot ->> 'runnerVersion')::integer = NEW.runner_version
			AND project.is_canonical_seed = false
	) THEN
		RAISE EXCEPTION 'private integration run pins do not match an immutable scoped plan version';
	END IF;
	IF NEW.fixture_version NOT IN (1,2)
		OR NEW.check_type NOT IN (
			'connectivity','authentication-contract','schema','happy-path',
			'malformed-payload','timeout','retry','duplicate-delivery',
			'rate-limit','signature-failure'
		)
		OR NEW.outcome NOT IN ('passed','failed')
		OR NEW.evidence_code <> (
			'fixture-v' || NEW.fixture_version::text || ':' || NEW.check_type || ':' ||
			CASE NEW.outcome
				WHEN 'passed' THEN 'matched'
				WHEN 'failed' THEN 'mismatch'
				ELSE 'invalid'
			END
		)
	THEN
		RAISE EXCEPTION 'private integration run evidence is unsafe';
	END IF;
	RETURN NEW;
END;
$$;
