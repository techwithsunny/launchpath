CREATE TABLE "operational_events" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" varchar(20) NOT NULL,
	"route" varchar(200) NOT NULL,
	"error_class" varchar(80),
	"digest" varchar(40),
	"duration_ms" integer,
	"occurred_at" timestamp with time zone NOT NULL,
	CONSTRAINT "operational_events_kind_supported" CHECK ("operational_events"."kind" in ('server-error', 'slow-operation')),
	CONSTRAINT "operational_events_duration_nonnegative" CHECK ("operational_events"."duration_ms" is null or "operational_events"."duration_ms" >= 0)
);
--> statement-breakpoint
CREATE INDEX "operational_events_order_idx" ON "operational_events" USING btree ("occurred_at");