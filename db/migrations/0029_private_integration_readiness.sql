CREATE TABLE "private_integration_plans" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"name" varchar(180) NOT NULL,
	"integration_type" varchar(40) NOT NULL,
	"critical" boolean NOT NULL,
	"business_purpose" text NOT NULL,
	"owner" varchar(160) NOT NULL,
	"dependency" text NOT NULL,
	"environment" varchar(120) NOT NULL,
	"authentication_method" varchar(160) NOT NULL,
	"required_scopes" jsonb NOT NULL,
	"endpoint" text NOT NULL,
	"payload_schema" text NOT NULL,
	"retries" text NOT NULL,
	"timeout_ms" integer NOT NULL,
	"idempotency_expectation" text NOT NULL,
	"rate_limit" text NOT NULL,
	"monitoring_owner" varchar(160) NOT NULL,
	"rollback_plan" text NOT NULL,
	"fixture_version" integer NOT NULL,
	"check_policy_version" integer NOT NULL,
	"runner_version" integer NOT NULL,
	"created_by_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "private_integration_plans_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "private_integration_plans_type_supported" CHECK ("private_integration_plans"."integration_type" IN ('rest-api','outbound-webhook','inbound-webhook','sso','scheduled-file-exchange','analytics-export')),
	CONSTRAINT "private_integration_plans_versions_supported" CHECK ("private_integration_plans"."fixture_version" IN (1,2) AND "private_integration_plans"."check_policy_version" = 1 AND "private_integration_plans"."runner_version" = 1 AND "private_integration_plans"."version" > 0),
	CONSTRAINT "private_integration_plans_timeout_bounded" CHECK ("private_integration_plans"."timeout_ms" BETWEEN 100 AND 120000),
	CONSTRAINT "private_integration_plans_scopes_array" CHECK (jsonb_typeof("private_integration_plans"."required_scopes") = 'array' AND jsonb_array_length("private_integration_plans"."required_scopes") BETWEEN 1 AND 30)
);
--> statement-breakpoint
CREATE TABLE "private_integration_test_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"integration_id" text NOT NULL,
	"check_type" varchar(60) NOT NULL,
	"outcome" varchar(20) NOT NULL,
	"attempts" integer NOT NULL,
	"evidence_code" varchar(180) NOT NULL,
	"evidence_digest" varchar(71) NOT NULL,
	"integration_plan_version" integer NOT NULL,
	"fixture_version" integer NOT NULL,
	"check_policy_version" integer NOT NULL,
	"runner_version" integer NOT NULL,
	"actor_user_id" text NOT NULL,
	"executed_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "private_integration_runs_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "private_integration_runs_check_supported" CHECK ("private_integration_test_runs"."check_type" IN ('connectivity','authentication-contract','schema','happy-path','malformed-payload','timeout','retry','duplicate-delivery','rate-limit','signature-failure')),
	CONSTRAINT "private_integration_runs_outcome_supported" CHECK ("private_integration_test_runs"."outcome" IN ('passed','failed')),
	CONSTRAINT "private_integration_runs_attempts_bounded" CHECK ("private_integration_test_runs"."attempts" BETWEEN 1 AND 3),
	CONSTRAINT "private_integration_runs_pins_supported" CHECK ("private_integration_test_runs"."integration_plan_version" > 0 AND "private_integration_test_runs"."fixture_version" IN (1,2) AND "private_integration_test_runs"."check_policy_version" = 1 AND "private_integration_test_runs"."runner_version" = 1),
	CONSTRAINT "private_integration_runs_digest_sha256" CHECK ("private_integration_test_runs"."evidence_digest" ~ '^sha256:[0-9a-f]{64}$'),
	CONSTRAINT "private_integration_runs_timestamps_ordered" CHECK ("private_integration_test_runs"."completed_at" >= "private_integration_test_runs"."executed_at")
);
--> statement-breakpoint
ALTER TABLE "private_integration_plans" ADD CONSTRAINT "private_integration_plans_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "private_integration_plans" ADD CONSTRAINT "private_integration_plans_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "private_integration_test_runs" ADD CONSTRAINT "private_integration_test_runs_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "private_integration_test_runs" ADD CONSTRAINT "private_integration_runs_scoped_plan_fk" FOREIGN KEY ("workspace_id","project_id","integration_id") REFERENCES "public"."private_integration_plans"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "private_integration_plans_project_order_idx" ON "private_integration_plans" USING btree ("workspace_id","project_id","name","id");--> statement-breakpoint
CREATE INDEX "private_integration_runs_plan_order_idx" ON "private_integration_test_runs" USING btree ("workspace_id","project_id","integration_id","executed_at","id");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private_integration_metadata_is_safe(value text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
	SELECT value IS NOT NULL
		AND value !~* '(api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|client[_-]?secret|webhook[_-]?secret|private[_-]?key|authorization)[[:space:]]*[:=][[:space:]]*[^[:space:]]+'
		AND value !~* '-----BEGIN [A-Z ]*PRIVATE KEY-----'
		AND value !~* 'bearer[[:space:]]+[a-z0-9._~+/=-]{12,}'
		AND value !~ 'eyJ[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}\.'
		AND value !~* '((sk|pk|rk|whsec)[_-][a-z0-9_-]{16,}|(gh[pousr]_|github_pat_)[a-z0-9_]{16,}|AKIA[0-9A-Z]{16}|[a-f0-9]{40,})'
		AND value !~* 'https?://[^[:space:]/]+:[^[:space:]@]+@'
		AND value !~* 'https?://[^[:space:]]*[?&](api_key|apikey|access_token|token|password|passwd|secret|client_secret|signature|sig)='
		AND value !~* '(api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|client[_-]?secret|webhook[_-]?secret|private[_-]?key|authorization)(%3a|%3d)'
		AND value !~* 'bearer(%20|\+)[a-z0-9._~+/=-]{12,}'
		AND value !~* '(%2d){5}BEGIN(%20|\+)[A-Z(%20|\+)]+PRIVATE(%20|\+)KEY(%2d){5}';
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION private_integration_endpoint_is_safe(value text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
	SELECT value IS NOT NULL
		AND value ~* '^https://(([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+(invalid|example)|example\.com)(:443)?(/[a-z0-9._~!$&''()*+,;=:@/-]*)?$';
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_private_integration_plan_boundary()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
	scope_value jsonb;
BEGIN
	IF EXISTS (
		SELECT 1 FROM implementation_projects project
		WHERE project.workspace_id = NEW.workspace_id
			AND project.id = NEW.project_id
			AND project.is_canonical_seed = true
	) THEN
		RAISE EXCEPTION 'private integration plans cannot reference canonical projects';
	END IF;
	IF NOT private_integration_endpoint_is_safe(NEW.endpoint)
	THEN
		RAISE EXCEPTION 'private integration endpoint violates the synthetic URL policy';
	END IF;
	IF length(btrim(NEW.name)) NOT BETWEEN 2 AND 180
		OR length(btrim(NEW.business_purpose)) NOT BETWEEN 8 AND 2000
		OR length(btrim(NEW.owner)) NOT BETWEEN 2 AND 160
		OR length(btrim(NEW.dependency)) NOT BETWEEN 2 AND 1000
		OR length(btrim(NEW.environment)) NOT BETWEEN 2 AND 120
		OR length(btrim(NEW.authentication_method)) NOT BETWEEN 2 AND 160
		OR length(btrim(NEW.endpoint)) NOT BETWEEN 1 AND 2000
		OR length(btrim(NEW.payload_schema)) NOT BETWEEN 2 AND 20000
		OR length(btrim(NEW.retries)) NOT BETWEEN 2 AND 1000
		OR length(btrim(NEW.idempotency_expectation)) NOT BETWEEN 2 AND 1000
		OR length(btrim(NEW.rate_limit)) NOT BETWEEN 2 AND 500
		OR length(btrim(NEW.monitoring_owner)) NOT BETWEEN 2 AND 160
		OR length(btrim(NEW.rollback_plan)) NOT BETWEEN 8 AND 2000
	THEN
		RAISE EXCEPTION 'private integration checklist metadata is incomplete';
	END IF;
	IF NEW.endpoint ~ '[%?#]'
		OR NOT private_integration_metadata_is_safe(NEW.name)
		OR NOT private_integration_metadata_is_safe(NEW.business_purpose)
		OR NOT private_integration_metadata_is_safe(NEW.owner)
		OR NOT private_integration_metadata_is_safe(NEW.dependency)
		OR NOT private_integration_metadata_is_safe(NEW.environment)
		OR NOT private_integration_metadata_is_safe(NEW.authentication_method)
		OR NOT private_integration_metadata_is_safe(NEW.endpoint)
		OR NOT private_integration_metadata_is_safe(NEW.payload_schema)
		OR NOT private_integration_metadata_is_safe(NEW.retries)
		OR NOT private_integration_metadata_is_safe(NEW.idempotency_expectation)
		OR NOT private_integration_metadata_is_safe(NEW.rate_limit)
		OR NOT private_integration_metadata_is_safe(NEW.monitoring_owner)
		OR NOT private_integration_metadata_is_safe(NEW.rollback_plan)
	THEN
		RAISE EXCEPTION 'private integration metadata is unsafe';
	END IF;
	FOR scope_value IN SELECT value FROM jsonb_array_elements(NEW.required_scopes)
	LOOP
		IF jsonb_typeof(scope_value) <> 'string'
			OR length(scope_value #>> '{}') NOT BETWEEN 1 AND 120
			OR NOT private_integration_metadata_is_safe(scope_value #>> '{}')
		THEN
			RAISE EXCEPTION 'private integration scopes are unsafe';
		END IF;
	END LOOP;
	RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER private_integration_plans_safe_boundary BEFORE INSERT OR UPDATE ON private_integration_plans FOR EACH ROW EXECUTE FUNCTION enforce_private_integration_plan_boundary();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_private_integration_run_pins()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	IF NOT EXISTS (
		SELECT 1
		FROM private_integration_plans plan
		JOIN implementation_projects project
			ON project.workspace_id = plan.workspace_id
			AND project.id = plan.project_id
		WHERE plan.workspace_id = NEW.workspace_id
			AND plan.project_id = NEW.project_id
			AND plan.id = NEW.integration_id
			AND project.is_canonical_seed = false
			AND plan.version = NEW.integration_plan_version
			AND plan.fixture_version = NEW.fixture_version
			AND plan.check_policy_version = NEW.check_policy_version
			AND plan.runner_version = NEW.runner_version
	) THEN
		RAISE EXCEPTION 'private integration run pins do not match the current scoped plan';
	END IF;
	IF NOT private_integration_metadata_is_safe(NEW.evidence_code) THEN
		RAISE EXCEPTION 'private integration run evidence is unsafe';
	END IF;
	RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER private_integration_runs_complete BEFORE INSERT ON private_integration_test_runs FOR EACH ROW EXECUTE FUNCTION enforce_private_integration_run_pins();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION prevent_private_integration_run_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	RAISE EXCEPTION 'private integration runs are immutable';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER private_integration_runs_immutable BEFORE UPDATE OR DELETE ON private_integration_test_runs FOR EACH ROW EXECUTE FUNCTION prevent_private_integration_run_mutation();
