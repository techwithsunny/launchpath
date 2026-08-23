CREATE TABLE "corpus_chunks" (
	"id" text PRIMARY KEY NOT NULL,
	"document_id" text NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"ordinal" integer NOT NULL,
	"text" text NOT NULL,
	"entity_type" varchar(100) NOT NULL,
	"entity_id" text NOT NULL,
	"entity_version" integer NOT NULL,
	"source_path" varchar(500) NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"indexed_at" timestamp with time zone NOT NULL,
	"visibility" varchar(20) NOT NULL,
	"permission_tags" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "corpus_chunks_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "corpus_chunks_document_ordinal_unique" UNIQUE("workspace_id","project_id","document_id","ordinal"),
	CONSTRAINT "corpus_chunks_ordinal_positive" CHECK ("corpus_chunks"."ordinal" > 0),
	CONSTRAINT "corpus_chunks_entity_version_positive" CHECK ("corpus_chunks"."entity_version" > 0),
	CONSTRAINT "corpus_chunks_visibility_supported" CHECK ("corpus_chunks"."visibility" IN ('public','workspace')),
	CONSTRAINT "corpus_chunks_text_not_empty" CHECK (length(trim("corpus_chunks"."text")) > 0)
);
--> statement-breakpoint
CREATE TABLE "corpus_documents" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"entity_type" varchar(100) NOT NULL,
	"entity_id" text NOT NULL,
	"entity_version" integer NOT NULL,
	"title" varchar(240) NOT NULL,
	"canonical_text" text NOT NULL,
	"source_path" varchar(500) NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"approved_at" timestamp with time zone NOT NULL,
	"indexed_at" timestamp with time zone NOT NULL,
	"visibility" varchar(20) NOT NULL,
	"permission_tags" jsonb NOT NULL,
	"content_checksum" varchar(71) NOT NULL,
	"state" varchar(20) NOT NULL,
	"is_prompt_injection_fixture" boolean DEFAULT false NOT NULL,
	"superseded_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "corpus_documents_scoped_id_unique" UNIQUE("workspace_id","project_id","id"),
	CONSTRAINT "corpus_documents_entity_version_unique" UNIQUE("workspace_id","project_id","entity_type","entity_id","entity_version"),
	CONSTRAINT "corpus_documents_entity_version_positive" CHECK ("corpus_documents"."entity_version" > 0),
	CONSTRAINT "corpus_documents_visibility_supported" CHECK ("corpus_documents"."visibility" IN ('public','workspace')),
	CONSTRAINT "corpus_documents_state_supported" CHECK ("corpus_documents"."state" IN ('active','superseded','deleted')),
	CONSTRAINT "corpus_documents_checksum_sha256" CHECK ("corpus_documents"."content_checksum" ~ '^sha256:[0-9a-f]{64}$'),
	CONSTRAINT "corpus_documents_text_not_empty" CHECK (length(trim("corpus_documents"."canonical_text")) > 0)
);
--> statement-breakpoint
ALTER TABLE "corpus_chunks" ADD CONSTRAINT "corpus_chunks_scoped_document_fk" FOREIGN KEY ("workspace_id","project_id","document_id") REFERENCES "public"."corpus_documents"("workspace_id","project_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "corpus_documents" ADD CONSTRAINT "corpus_documents_workspace_project_fk" FOREIGN KEY ("workspace_id","project_id") REFERENCES "public"."implementation_projects"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "corpus_chunks_scope_idx" ON "corpus_chunks" USING btree ("workspace_id","project_id","entity_type","entity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "corpus_documents_one_active_entity_idx" ON "corpus_documents" USING btree ("workspace_id","project_id","entity_type","entity_id") WHERE "corpus_documents"."state" = 'active';
