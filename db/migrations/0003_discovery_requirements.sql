CREATE TYPE "public"."questionnaire_response_status" AS ENUM('draft', 'submitted', 'clarification-needed', 'confirmed', 'superseded');--> statement-breakpoint
CREATE TYPE "public"."questionnaire_response_type" AS ENUM('text', 'single-choice', 'multiple-choice', 'number', 'date', 'evidence-reference');--> statement-breakpoint
CREATE TYPE "public"."questionnaire_run_status" AS ENUM('draft', 'submitted', 'clarification-needed', 'confirmed', 'superseded');--> statement-breakpoint
CREATE TYPE "public"."questionnaire_template_status" AS ENUM('draft', 'published', 'retired');--> statement-breakpoint
CREATE TYPE "public"."requirement_priority" AS ENUM('critical', 'high', 'medium', 'low');--> statement-breakpoint
CREATE TYPE "public"."requirement_status" AS ENUM('draft', 'confirmed', 'superseded');--> statement-breakpoint
CREATE TABLE "questionnaire_questions" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"template_id" text NOT NULL,
	"section" varchar(120) NOT NULL,
	"prompt" text NOT NULL,
	"response_type" "questionnaire_response_type" NOT NULL,
	"required" boolean DEFAULT false NOT NULL,
	"sort_order" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "questionnaire_questions_workspace_id_id_unique" UNIQUE("workspace_id","id"),
	CONSTRAINT "questionnaire_questions_template_sort_unique" UNIQUE("template_id","sort_order"),
	CONSTRAINT "questionnaire_questions_sort_positive" CHECK ("questionnaire_questions"."sort_order" > 0),
	CONSTRAINT "questionnaire_questions_version_positive" CHECK ("questionnaire_questions"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "questionnaire_responses" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"run_id" text NOT NULL,
	"question_id" text NOT NULL,
	"respondent_stakeholder_id" text,
	"answer" text NOT NULL,
	"status" "questionnaire_response_status" DEFAULT 'draft' NOT NULL,
	"clarification" text,
	"supersedes_response_id" text,
	"responded_at" timestamp with time zone NOT NULL,
	"confirmed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "questionnaire_responses_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "questionnaire_responses_version_positive" CHECK ("questionnaire_responses"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "questionnaire_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"template_id" text NOT NULL,
	"status" "questionnaire_run_status" DEFAULT 'draft' NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"confirmed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "questionnaire_runs_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "questionnaire_runs_version_positive" CHECK ("questionnaire_runs"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "questionnaire_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"name" varchar(200) NOT NULL,
	"version_number" integer NOT NULL,
	"status" "questionnaire_template_status" DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "questionnaire_templates_workspace_id_id_unique" UNIQUE("workspace_id","id"),
	CONSTRAINT "questionnaire_templates_workspace_name_version_unique" UNIQUE("workspace_id","name","version_number"),
	CONSTRAINT "questionnaire_templates_version_number_positive" CHECK ("questionnaire_templates"."version_number" > 0),
	CONSTRAINT "questionnaire_templates_version_positive" CHECK ("questionnaire_templates"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "requirements" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"key" varchar(40) NOT NULL,
	"statement" text NOT NULL,
	"rationale" text NOT NULL,
	"source_response_id" text NOT NULL,
	"owner_stakeholder_id" text NOT NULL,
	"priority" "requirement_priority" NOT NULL,
	"acceptance_criteria" text NOT NULL,
	"status" "requirement_status" DEFAULT 'draft' NOT NULL,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"uat_coverage_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "requirements_workspace_project_key_unique" UNIQUE("workspace_id","project_id","key"),
	CONSTRAINT "requirements_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "requirements_uat_coverage_nonnegative" CHECK ("requirements"."uat_coverage_count" >= 0),
	CONSTRAINT "requirements_version_positive" CHECK ("requirements"."version" > 0)
);
--> statement-breakpoint
ALTER TABLE "questionnaire_questions" ADD CONSTRAINT "questionnaire_questions_workspace_template_fk" FOREIGN KEY ("workspace_id","template_id") REFERENCES "public"."questionnaire_templates"("workspace_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questionnaire_responses" ADD CONSTRAINT "questionnaire_responses_workspace_project_run_fk" FOREIGN KEY ("workspace_id","project_id","run_id") REFERENCES "public"."questionnaire_runs"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questionnaire_responses" ADD CONSTRAINT "questionnaire_responses_workspace_question_fk" FOREIGN KEY ("workspace_id","question_id") REFERENCES "public"."questionnaire_questions"("workspace_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questionnaire_responses" ADD CONSTRAINT "questionnaire_responses_workspace_project_respondent_fk" FOREIGN KEY ("workspace_id","project_id","respondent_stakeholder_id") REFERENCES "public"."stakeholders"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questionnaire_runs" ADD CONSTRAINT "questionnaire_runs_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questionnaire_runs" ADD CONSTRAINT "questionnaire_runs_workspace_template_fk" FOREIGN KEY ("workspace_id","template_id") REFERENCES "public"."questionnaire_templates"("workspace_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questionnaire_templates" ADD CONSTRAINT "questionnaire_templates_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requirements" ADD CONSTRAINT "requirements_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requirements" ADD CONSTRAINT "requirements_workspace_project_source_fk" FOREIGN KEY ("workspace_id","project_id","source_response_id") REFERENCES "public"."questionnaire_responses"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requirements" ADD CONSTRAINT "requirements_workspace_project_owner_fk" FOREIGN KEY ("workspace_id","project_id","owner_stakeholder_id") REFERENCES "public"."stakeholders"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "questionnaire_responses_workspace_project_idx" ON "questionnaire_responses" USING btree ("workspace_id","project_id");--> statement-breakpoint
CREATE INDEX "questionnaire_runs_workspace_project_idx" ON "questionnaire_runs" USING btree ("workspace_id","project_id");--> statement-breakpoint
CREATE INDEX "requirements_workspace_project_idx" ON "requirements" USING btree ("workspace_id","project_id");--> statement-breakpoint
CREATE FUNCTION enforce_confirmed_requirement_source() RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM questionnaire_responses response
    WHERE response.workspace_id = NEW.workspace_id
      AND response.project_id = NEW.project_id
      AND response.id = NEW.source_response_id
      AND response.status = 'confirmed'
  ) THEN
    RAISE EXCEPTION 'Requirement source must be an accessible confirmed response';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER requirements_confirmed_source
BEFORE INSERT OR UPDATE OF workspace_id, project_id, source_response_id
ON requirements
FOR EACH ROW EXECUTE FUNCTION enforce_confirmed_requirement_source();--> statement-breakpoint
CREATE TRIGGER questionnaire_runs_canonical_read_only
	BEFORE UPDATE OR DELETE ON questionnaire_runs
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER questionnaire_responses_canonical_read_only
	BEFORE UPDATE OR DELETE ON questionnaire_responses
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER requirements_canonical_read_only
	BEFORE UPDATE OR DELETE ON requirements
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE FUNCTION prevent_published_questionnaire_mutation() RETURNS trigger AS $$
DECLARE
	template_is_published boolean := false;
BEGIN
	IF TG_TABLE_NAME = 'questionnaire_templates' THEN
		template_is_published := OLD.status = 'published';
	ELSE
		SELECT status = 'published' INTO template_is_published
		FROM questionnaire_templates
		WHERE workspace_id = OLD.workspace_id AND id = OLD.template_id;
	END IF;

	IF template_is_published THEN
		RAISE EXCEPTION 'published questionnaire versions are immutable';
	END IF;

	IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
	RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER questionnaire_templates_published_immutable
	BEFORE UPDATE OR DELETE ON questionnaire_templates
	FOR EACH ROW EXECUTE FUNCTION prevent_published_questionnaire_mutation();--> statement-breakpoint
CREATE TRIGGER questionnaire_questions_published_immutable
	BEFORE UPDATE OR DELETE ON questionnaire_questions
	FOR EACH ROW EXECUTE FUNCTION prevent_published_questionnaire_mutation();
