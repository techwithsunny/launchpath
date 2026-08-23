CREATE TABLE "integration_contract_tests" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"integration_id" text NOT NULL,
	"scenario" varchar(60) NOT NULL,
	"passed" boolean NOT NULL,
	"attempts" integer NOT NULL,
	"idempotency_key" varchar(120),
	"evidence" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "integration_contract_tests_scenario_unique" UNIQUE("integration_id","scenario"),
	CONSTRAINT "integration_contract_tests_attempts_positive" CHECK ("integration_contract_tests"."attempts" > 0 AND "integration_contract_tests"."attempts" <= 3),
	CONSTRAINT "integration_contract_tests_scenario_supported" CHECK ("integration_contract_tests"."scenario" IN ('happy-path','malformed-payload','timeout','retry','duplicate-delivery','rate-limit','signature-failure'))
);
--> statement-breakpoint
CREATE TABLE "integration_readiness_checks" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"integration_id" text NOT NULL,
	"label" varchar(120) NOT NULL,
	"required" boolean NOT NULL,
	"passed" boolean NOT NULL,
	"evidence" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "integration_checks_integration_label_unique" UNIQUE("integration_id","label")
);
--> statement-breakpoint
CREATE TABLE "integrations" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"name" varchar(180) NOT NULL,
	"kind" varchar(30) NOT NULL,
	"critical" boolean NOT NULL,
	"owner" varchar(160) NOT NULL,
	"fixture_version" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "integrations_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "integrations_kind_supported" CHECK ("integrations"."kind" IN ('api','webhook','file-transfer','identity')),
	CONSTRAINT "integrations_fixture_version_positive" CHECK ("integrations"."fixture_version" > 0)
);
--> statement-breakpoint
ALTER TABLE "integration_contract_tests" ADD CONSTRAINT "integration_contract_tests_scoped_integration_fk" FOREIGN KEY ("workspace_id","project_id","integration_id") REFERENCES "public"."integrations"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "integration_readiness_checks" ADD CONSTRAINT "integration_checks_scoped_integration_fk" FOREIGN KEY ("workspace_id","project_id","integration_id") REFERENCES "public"."integrations"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "integrations" ADD CONSTRAINT "integrations_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE TRIGGER integrations_canonical_read_only BEFORE UPDATE OR DELETE ON integrations FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER integration_readiness_checks_canonical_read_only BEFORE UPDATE OR DELETE ON integration_readiness_checks FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER integration_contract_tests_canonical_read_only BEFORE UPDATE OR DELETE ON integration_contract_tests FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
