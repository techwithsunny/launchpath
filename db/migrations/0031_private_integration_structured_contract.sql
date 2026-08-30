ALTER TABLE "private_integration_plans" ALTER COLUMN "environment" SET DATA TYPE varchar(40);--> statement-breakpoint
ALTER TABLE "private_integration_plans" ALTER COLUMN "authentication_method" SET DATA TYPE varchar(60);--> statement-breakpoint
ALTER TABLE "private_integration_plans" ALTER COLUMN "payload_schema" SET DATA TYPE jsonb USING "payload_schema"::jsonb;--> statement-breakpoint
ALTER TABLE "private_integration_plans" ADD COLUMN "retry_count" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "private_integration_plans" ADD COLUMN "idempotency_mode" varchar(40) NOT NULL;--> statement-breakpoint
ALTER TABLE "private_integration_plans" ADD COLUMN "rate_limit_per_minute" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "private_integration_plans" ADD COLUMN "signature_contract" varchar(40) NOT NULL;--> statement-breakpoint
CREATE INDEX "private_integration_runs_history_keyset_idx" ON "private_integration_test_runs" USING btree ("workspace_id","project_id","executed_at" desc,"id" desc);--> statement-breakpoint
CREATE INDEX "private_integration_runs_latest_check_idx" ON "private_integration_test_runs" USING btree ("workspace_id","project_id","integration_id","check_type","executed_at" desc,"id" desc);--> statement-breakpoint
ALTER TABLE "private_integration_plans" DROP COLUMN "retries";--> statement-breakpoint
ALTER TABLE "private_integration_plans" DROP COLUMN "idempotency_expectation";--> statement-breakpoint
ALTER TABLE "private_integration_plans" DROP COLUMN "rate_limit";--> statement-breakpoint
ALTER TABLE "private_integration_plans" ADD CONSTRAINT "private_integration_plans_structured_contract" CHECK ("private_integration_plans"."environment" IN ('synthetic-test','synthetic-staging') AND "private_integration_plans"."authentication_method" IN ('oauth-2-client-credentials','signed-webhook','saml-2','none') AND "private_integration_plans"."retry_count" BETWEEN 0 AND 10 AND "private_integration_plans"."idempotency_mode" IN ('none','event-identifier') AND "private_integration_plans"."rate_limit_per_minute" BETWEEN 1 AND 100000 AND "private_integration_plans"."signature_contract" IN ('none','hmac-sha256','ed25519'));--> statement-breakpoint
CREATE OR REPLACE FUNCTION private_integration_decode_boundary(value text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
	current_value text := value;
	decoded text;
	position integer;
	hex_pair text;
	round integer;
BEGIN
	FOR round IN 1..4 LOOP
		current_value := replace(current_value, '+', ' ');
		decoded := '';
		position := 1;
		WHILE position <= length(current_value) LOOP
			hex_pair := substring(current_value FROM position + 1 FOR 2);
			IF substring(current_value FROM position FOR 1) = '%'
				AND hex_pair ~ '^[0-9A-Fa-f]{2}$'
				AND hex_pair <> '00'
			THEN
				decoded := decoded || chr(('x' || hex_pair)::bit(8)::integer);
				position := position + 3;
			ELSE
				decoded := decoded || substring(current_value FROM position FOR 1);
				position := position + 1;
			END IF;
		END LOOP;
		current_value := decoded;
	END LOOP;
	RETURN current_value;
END;
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION private_integration_assignment_key_is_sensitive(value text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
	normalized text;
	collapsed text := '';
	tokens text[];
	token text;
	candidate text;
	position integer;
	next_token text;
BEGIN
	normalized := private_integration_decode_boundary(value);
	IF normalized ~* '%(0[1-9a-f]|[1-9a-f][0-9a-f])' THEN
		RETURN true;
	END IF;
	normalized := regexp_replace(normalized, '%[A-Za-z0-9]{0,2}', ' ', 'g');
	normalized := regexp_replace(normalized, '([A-Z]+)([A-Z][a-z])', '\1 \2', 'g');
	normalized := regexp_replace(normalized, '([a-z0-9])([A-Z])', '\1 \2', 'g');
	tokens := regexp_split_to_array(lower(normalized), '[^a-z0-9]+');
	FOR position IN 1..coalesce(array_length(tokens, 1), 0) LOOP
		token := tokens[position];
		IF token = '' THEN CONTINUE; END IF;
		collapsed := collapsed || token;
		candidate := token;
		LOOP
			IF candidate = ANY (ARRAY[
				'auth','authentication','authorization','credential','credentials',
				'jwt','passwd','passwds','password','passwords','secret','secrets',
				'sig','signature','signatures','token','tokens'
			]) OR candidate ~ '(credential|password|passwd|secret|token|jwt|signature)s?$'
				OR candidate ~ '(apikey|privatekey|webhooksecret)s?$'
			THEN
				RETURN true;
			END IF;
			IF candidate ~ 'value$' AND length(candidate) > 5 THEN
				candidate := left(candidate, -5);
			ELSIF candidate ~ 'key$' AND length(candidate) > 3 THEN
				candidate := left(candidate, -3);
			ELSE
				EXIT;
			END IF;
		END LOOP;
		next_token := tokens[position + 1];
		IF (token = 'api' AND next_token IN ('key','keys'))
			OR (token = 'private' AND next_token IN ('key','keys'))
			OR (token = 'webhook' AND next_token IN ('secret','secrets'))
		THEN
			RETURN true;
		END IF;
	END LOOP;
	candidate := collapsed;
	LOOP
		IF candidate ~ '(credential|password|passwd|secret|token|jwt|signature)s?$'
			OR candidate ~ '(apikey|privatekey|webhooksecret)s?$'
		THEN
			RETURN true;
		END IF;
		IF candidate ~ 'value$' AND length(candidate) > 5 THEN
			candidate := left(candidate, -5);
		ELSIF candidate ~ 'key$' AND length(candidate) > 3 THEN
			candidate := left(candidate, -3);
		ELSE
			EXIT;
		END IF;
	END LOOP;
	RETURN false;
END;
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION private_integration_metadata_is_safe(value text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
	decoded text;
	assignment text[];
BEGIN
	IF value IS NULL THEN RETURN false; END IF;
	decoded := private_integration_decode_boundary(value);
	IF decoded ~* '%(0[1-9a-f]|[1-9a-f][0-9a-f])'
		OR decoded ~* '-----BEGIN [A-Z ]*PRIVATE KEY-----'
		OR decoded ~* 'bearer[[:space:]]+[a-z0-9._~+/=-]{12,}'
		OR decoded ~ 'eyJ[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}\.'
		OR decoded ~* '((sk|pk|rk|whsec)[_-][a-z0-9_-]{16,}|(gh[pousr]_|github_pat_)[a-z0-9_]{16,}|AKIA[0-9A-Z]{16}|[a-f0-9]{40,})'
		OR decoded ~* 'https?://[^[:space:]/]+:[^[:space:]@]+@'
		OR decoded ~* 'https?://[^[:space:]<>"'']*[?&][[:space:]]*(api[[:space:]_-]*keys?|access[[:space:]_-]*tokens?|refresh[[:space:]_-]*tokens?|tokens?|passwords?|passwds?|credentials?|secrets?|client[[:space:]_-]*secrets?|webhook[[:space:]_-]*secrets?|private[[:space:]_-]*keys?|auth(entication|orization)?|signatures?|sig)[[:space:]]*='
	THEN
		RETURN false;
	END IF;
	FOR assignment IN
		SELECT regexp_matches(
			decoded,
			'([^=:]+)[=:]',
			'g'
		)
	LOOP
		IF private_integration_assignment_key_is_sensitive(right(assignment[1], 512)) THEN
			RETURN false;
		END IF;
	END LOOP;
	RETURN true;
END;
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_private_integration_plan_boundary()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
	scope_value jsonb;
	schema_key text;
	schema_definition jsonb;
BEGIN
	PERFORM 1 FROM implementation_projects project
	WHERE project.workspace_id = NEW.workspace_id AND project.id = NEW.project_id
	FOR UPDATE;
	IF NOT FOUND THEN
		RAISE EXCEPTION 'private integration plans cannot reference unavailable projects';
	END IF;
	IF EXISTS (
		SELECT 1 FROM implementation_projects project
		WHERE project.workspace_id = NEW.workspace_id
			AND project.id = NEW.project_id
			AND project.is_canonical_seed = true
	) THEN
		RAISE EXCEPTION 'private integration plans cannot reference canonical projects';
	END IF;
	IF TG_OP = 'INSERT' AND (
		SELECT count(*) FROM private_integration_plans plan
		WHERE plan.workspace_id = NEW.workspace_id AND plan.project_id = NEW.project_id
	) >= 50 THEN
		RAISE EXCEPTION 'private integration project plan limit exceeded';
	END IF;
	IF NOT private_integration_endpoint_is_safe(NEW.endpoint) THEN
		RAISE EXCEPTION 'private integration endpoint violates the synthetic URL policy';
	END IF;
	IF length(btrim(NEW.name)) NOT BETWEEN 2 AND 180
		OR length(btrim(NEW.business_purpose)) NOT BETWEEN 8 AND 2000
		OR length(btrim(NEW.owner)) NOT BETWEEN 2 AND 160
		OR length(btrim(NEW.dependency)) NOT BETWEEN 2 AND 1000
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
		OR NOT private_integration_metadata_is_safe(NEW.endpoint)
		OR NOT private_integration_metadata_is_safe(NEW.monitoring_owner)
		OR NOT private_integration_metadata_is_safe(NEW.rollback_plan)
	THEN
		RAISE EXCEPTION 'private integration metadata is unsafe';
	END IF;
	IF jsonb_typeof(NEW.payload_schema) <> 'object'
		OR NEW.payload_schema ->> 'type' <> 'object'
		OR jsonb_typeof(NEW.payload_schema -> 'required') <> 'array'
		OR jsonb_array_length(NEW.payload_schema -> 'required') NOT BETWEEN 1 AND 100
		OR jsonb_typeof(NEW.payload_schema -> 'properties') <> 'object'
		OR (SELECT count(*) FROM jsonb_object_keys(NEW.payload_schema -> 'properties')) NOT BETWEEN 1 AND 100
		OR (SELECT count(*) FROM jsonb_object_keys(NEW.payload_schema)) <> 3
		OR jsonb_array_length(NEW.payload_schema -> 'required') <> (
			SELECT count(DISTINCT value #>> '{}')
			FROM jsonb_array_elements(NEW.payload_schema -> 'required')
		)
	THEN
		RAISE EXCEPTION 'private integration payload schema is malformed';
	END IF;
	FOR scope_value IN SELECT value FROM jsonb_array_elements(NEW.payload_schema -> 'required')
	LOOP
		IF jsonb_typeof(scope_value) <> 'string'
			OR NOT (NEW.payload_schema -> 'properties') ? (scope_value #>> '{}')
		THEN
			RAISE EXCEPTION 'private integration payload schema is malformed';
		END IF;
	END LOOP;
	FOR schema_key, schema_definition IN
		SELECT key, value FROM jsonb_each(NEW.payload_schema -> 'properties')
	LOOP
		IF NOT private_integration_metadata_is_safe(schema_key || '=synthetic-value') THEN
			RAISE EXCEPTION 'private integration metadata is unsafe';
		END IF;
		IF schema_key !~ '^[A-Za-z][A-Za-z0-9_-]{0,119}$'
			OR jsonb_typeof(schema_definition) <> 'object'
			OR (SELECT count(*) FROM jsonb_object_keys(schema_definition)) <> 1
			OR schema_definition ->> 'type' NOT IN ('string','number','boolean')
		THEN
			RAISE EXCEPTION 'private integration payload schema is malformed';
		END IF;
	END LOOP;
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
$$;--> statement-breakpoint
CREATE OR REPLACE FUNCTION enforce_private_integration_plan_version_boundary()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
	head private_integration_plans%ROWTYPE;
	scope_value jsonb;
	schema_key text;
	schema_definition jsonb;
BEGIN
	SELECT * INTO head FROM private_integration_plans
	WHERE workspace_id = NEW.workspace_id AND project_id = NEW.project_id AND id = NEW.integration_id;
	IF NOT FOUND OR NEW.version_number NOT IN (head.version, head.version + 1) THEN
		RAISE EXCEPTION 'private integration plan version does not follow its scoped head';
	END IF;
	IF jsonb_typeof(NEW.snapshot) <> 'object'
		OR (SELECT count(*) FROM jsonb_object_keys(NEW.snapshot)) <> 21
		OR NOT NEW.snapshot ?& ARRAY[
			'name','integrationType','critical','businessPurpose','owner','dependency',
			'environment','authenticationMethod','requiredScopes','endpoint','payloadSchema',
			'retryCount','timeoutMs','idempotencyMode','rateLimitPerMinute','signatureContract',
			'monitoringOwner','rollbackPlan','fixtureVersion','checkPolicyVersion','runnerVersion'
		]
		OR jsonb_typeof(NEW.snapshot -> 'critical') <> 'boolean'
		OR jsonb_typeof(NEW.snapshot -> 'integrationType') <> 'string'
		OR jsonb_typeof(NEW.snapshot -> 'requiredScopes') <> 'array'
		OR jsonb_typeof(NEW.snapshot -> 'payloadSchema') <> 'object'
		OR (NEW.snapshot -> 'payloadSchema' ->> 'type') <> 'object'
		OR jsonb_typeof(NEW.snapshot -> 'payloadSchema' -> 'required') <> 'array'
		OR jsonb_array_length(NEW.snapshot -> 'payloadSchema' -> 'required') NOT BETWEEN 1 AND 100
		OR jsonb_typeof(NEW.snapshot -> 'payloadSchema' -> 'properties') <> 'object'
		OR (SELECT count(*) FROM jsonb_object_keys(NEW.snapshot -> 'payloadSchema')) <> 3
		OR (SELECT count(*) FROM jsonb_object_keys(NEW.snapshot -> 'payloadSchema' -> 'properties')) NOT BETWEEN 1 AND 100
		OR jsonb_typeof(NEW.snapshot -> 'retryCount') <> 'number'
		OR jsonb_typeof(NEW.snapshot -> 'timeoutMs') <> 'number'
		OR jsonb_typeof(NEW.snapshot -> 'rateLimitPerMinute') <> 'number'
		OR jsonb_typeof(NEW.snapshot -> 'fixtureVersion') <> 'number'
		OR jsonb_typeof(NEW.snapshot -> 'checkPolicyVersion') <> 'number'
		OR jsonb_typeof(NEW.snapshot -> 'runnerVersion') <> 'number'
		OR (NEW.snapshot ->> 'integrationType') NOT IN (
			'rest-api','outbound-webhook','inbound-webhook','sso',
			'scheduled-file-exchange','analytics-export'
		)
		OR (NEW.snapshot ->> 'fixtureVersion')::integer NOT IN (1,2)
		OR (NEW.snapshot ->> 'checkPolicyVersion')::integer <> 1
		OR (NEW.snapshot ->> 'runnerVersion')::integer <> 1
		OR (NEW.snapshot ->> 'retryCount')::integer NOT BETWEEN 0 AND 10
		OR (NEW.snapshot ->> 'timeoutMs')::integer NOT BETWEEN 100 AND 120000
		OR (NEW.snapshot ->> 'rateLimitPerMinute')::integer NOT BETWEEN 1 AND 100000
		OR (NEW.snapshot ->> 'environment') NOT IN ('synthetic-test','synthetic-staging')
		OR (NEW.snapshot ->> 'authenticationMethod') NOT IN ('oauth-2-client-credentials','signed-webhook','saml-2','none')
		OR (NEW.snapshot ->> 'idempotencyMode') NOT IN ('none','event-identifier')
		OR (NEW.snapshot ->> 'signatureContract') NOT IN ('none','hmac-sha256','ed25519')
	THEN
		RAISE EXCEPTION 'private integration plan version snapshot is malformed';
	END IF;
	IF NOT private_integration_endpoint_is_safe(NEW.snapshot ->> 'endpoint')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'name')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'businessPurpose')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'owner')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'dependency')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'monitoringOwner')
		OR NOT private_integration_metadata_is_safe(NEW.snapshot ->> 'rollbackPlan')
	THEN
		RAISE EXCEPTION 'private integration plan version snapshot is unsafe';
	END IF;
	IF jsonb_array_length(NEW.snapshot -> 'payloadSchema' -> 'required') <> (
		SELECT count(DISTINCT value #>> '{}')
		FROM jsonb_array_elements(NEW.snapshot -> 'payloadSchema' -> 'required')
	) THEN
		RAISE EXCEPTION 'private integration plan version snapshot is malformed';
	END IF;
	FOR scope_value IN SELECT value FROM jsonb_array_elements(NEW.snapshot -> 'payloadSchema' -> 'required')
	LOOP
		IF jsonb_typeof(scope_value) <> 'string'
			OR NOT (NEW.snapshot -> 'payloadSchema' -> 'properties') ? (scope_value #>> '{}')
		THEN
			RAISE EXCEPTION 'private integration plan version snapshot is malformed';
		END IF;
	END LOOP;
	FOR schema_key, schema_definition IN
		SELECT key, value FROM jsonb_each(NEW.snapshot -> 'payloadSchema' -> 'properties')
	LOOP
		IF NOT private_integration_metadata_is_safe(schema_key || '=synthetic-value') THEN
			RAISE EXCEPTION 'private integration plan version snapshot is unsafe';
		END IF;
		IF schema_key !~ '^[A-Za-z][A-Za-z0-9_-]{0,119}$'
			OR jsonb_typeof(schema_definition) <> 'object'
			OR (SELECT count(*) FROM jsonb_object_keys(schema_definition)) <> 1
			OR schema_definition ->> 'type' NOT IN ('string','number','boolean')
		THEN
			RAISE EXCEPTION 'private integration plan version snapshot is malformed';
		END IF;
	END LOOP;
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
