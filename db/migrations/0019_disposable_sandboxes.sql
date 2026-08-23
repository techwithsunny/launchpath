CREATE TABLE "demo_sandbox_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"token_digest" varchar(64) NOT NULL,
	"source_project_slug" varchar(80) NOT NULL,
	"snapshot" jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "demo_sandbox_sessions_token_digest_unique" UNIQUE("token_digest"),
	CONSTRAINT "demo_sandbox_sessions_source_supported" CHECK ("demo_sandbox_sessions"."source_project_slug" IN ('juniper-metrics','northstar-freight'))
);
--> statement-breakpoint
CREATE INDEX "demo_sandbox_sessions_expiry_idx" ON "demo_sandbox_sessions" USING btree ("expires_at");
--> statement-breakpoint
CREATE TABLE "demo_sandbox_uploads" (
	"id" text PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"storage_key" varchar(160) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "demo_sandbox_uploads_storage_key_unique" UNIQUE("storage_key")
);
--> statement-breakpoint
ALTER TABLE "demo_sandbox_uploads" ADD CONSTRAINT "demo_sandbox_uploads_session_id_demo_sandbox_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."demo_sandbox_sessions"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "demo_sandbox_uploads_session_idx" ON "demo_sandbox_uploads" USING btree ("session_id");
--> statement-breakpoint
CREATE TABLE "demo_sandbox_rate_limits" (
	"key_digest" varchar(64) PRIMARY KEY NOT NULL,
	"window_started_at" timestamp with time zone NOT NULL,
	"attempts" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "demo_sandbox_rate_limits_attempts_positive" CHECK ("demo_sandbox_rate_limits"."attempts" > 0)
);
