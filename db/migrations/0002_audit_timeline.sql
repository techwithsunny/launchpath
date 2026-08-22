DROP INDEX "audit_events_workspace_order_idx";--> statement-breakpoint
ALTER TABLE "audit_events" ADD COLUMN "project_id" text;--> statement-breakpoint
UPDATE "audit_events"
SET "project_id" = "entity_id"
WHERE "entity_type" = 'implementation-project';--> statement-breakpoint
UPDATE "audit_events" AS events
SET "project_id" = records."project_id"
FROM "tasks" AS records
WHERE events."project_id" IS NULL
	AND events."entity_type" = 'task'
	AND events."workspace_id" = records."workspace_id"
	AND events."entity_id" = records."id";--> statement-breakpoint
UPDATE "audit_events" AS events
SET "project_id" = records."project_id"
FROM "milestones" AS records
WHERE events."project_id" IS NULL
	AND events."entity_type" = 'milestone'
	AND events."workspace_id" = records."workspace_id"
	AND events."entity_id" = records."id";--> statement-breakpoint
UPDATE "audit_events" AS events
SET "project_id" = records."project_id"
FROM "risks" AS records
WHERE events."project_id" IS NULL
	AND events."entity_type" = 'risk'
	AND events."workspace_id" = records."workspace_id"
	AND events."entity_id" = records."id";--> statement-breakpoint
DO $$
BEGIN
	IF EXISTS (SELECT 1 FROM "audit_events" WHERE "project_id" IS NULL) THEN
		RAISE EXCEPTION 'audit events must resolve to a project before WP-1.3';
	END IF;
END;
$$;--> statement-breakpoint
ALTER TABLE "audit_events" ALTER COLUMN "project_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_events_workspace_project_order_idx" ON "audit_events" USING btree ("workspace_id","project_id","occurred_at","id");--> statement-breakpoint
CREATE FUNCTION audit_summary_is_redacted(summary jsonb) RETURNS boolean AS $$
	SELECT
		jsonb_typeof(COALESCE(summary, '{}'::jsonb)) = 'object'
		AND NOT EXISTS (
			SELECT 1
			FROM jsonb_object_keys(COALESCE(summary, '{}'::jsonb)) AS field(key)
			WHERE field.key <> ALL (ARRAY[
				'actualDate', 'approved', 'blocking', 'decision', 'dueDate',
				'forecastDate', 'impact', 'outcome', 'owner', 'phase',
				'probability', 'readiness', 'retest', 'score', 'status',
				'targetDate', 'version'
			])
		)
		AND NOT EXISTS (
			SELECT 1
			FROM jsonb_each(COALESCE(summary, '{}'::jsonb)) AS entry(key, value)
			WHERE jsonb_typeof(entry.value) NOT IN ('string', 'number', 'boolean', 'null')
				AND NOT (
					jsonb_typeof(entry.value) = 'array'
					AND NOT EXISTS (
						SELECT 1
						FROM jsonb_array_elements(
							CASE
								WHEN jsonb_typeof(entry.value) = 'array' THEN entry.value
								ELSE '[]'::jsonb
							END
						) AS element(value)
						WHERE jsonb_typeof(element.value) NOT IN ('string', 'number', 'boolean', 'null')
					)
				)
		)
		AND NOT EXISTS (
			SELECT 1
			FROM jsonb_each(COALESCE(summary, '{}'::jsonb)) AS entry(key, value)
			WHERE (
				jsonb_typeof(entry.value) = 'string'
				AND (
					length(entry.value #>> '{}') > 240
					OR entry.value #>> '{}' ~* '(bearer[[:space:]]+|password[[:space:]]*[:=]|token[[:space:]]*[:=]|secret[[:space:]]*[:=]|api[_-]?key[[:space:]]*[:=]|-----BEGIN [A-Z ]*PRIVATE KEY-----)'
				)
			)
			OR (
				jsonb_typeof(entry.value) = 'array'
				AND EXISTS (
					SELECT 1
					FROM jsonb_array_elements(entry.value) AS element(value)
					WHERE jsonb_typeof(element.value) = 'string'
						AND (
							length(element.value #>> '{}') > 240
							OR element.value #>> '{}' ~* '(bearer[[:space:]]+|password[[:space:]]*[:=]|token[[:space:]]*[:=]|secret[[:space:]]*[:=]|api[_-]?key[[:space:]]*[:=]|-----BEGIN [A-Z ]*PRIVATE KEY-----)'
						)
				)
			)
		);
$$ LANGUAGE sql IMMUTABLE PARALLEL SAFE;--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_before_summary_redacted" CHECK (audit_summary_is_redacted("audit_events"."before_summary"));--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_after_summary_redacted" CHECK (audit_summary_is_redacted("audit_events"."after_summary"));
