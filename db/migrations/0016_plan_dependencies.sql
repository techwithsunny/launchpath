CREATE TABLE "milestone_dependencies" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"milestone_id" text NOT NULL,
	"depends_on_milestone_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "milestone_dependencies_edge_unique" UNIQUE("milestone_id","depends_on_milestone_id"),
	CONSTRAINT "milestone_dependencies_not_self" CHECK ("milestone_dependencies"."milestone_id" <> "milestone_dependencies"."depends_on_milestone_id")
);
--> statement-breakpoint
CREATE TABLE "task_dependencies" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"project_id" text NOT NULL,
	"task_id" text NOT NULL,
	"depends_on_task_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "task_dependencies_edge_unique" UNIQUE("task_id","depends_on_task_id"),
	CONSTRAINT "task_dependencies_not_self" CHECK ("task_dependencies"."task_id" <> "task_dependencies"."depends_on_task_id")
);
--> statement-breakpoint
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id");--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_workspace_project_id_unique" UNIQUE("workspace_id","project_id","id");--> statement-breakpoint
ALTER TABLE "milestone_dependencies" ADD CONSTRAINT "milestone_dependencies_scoped_milestone_fk" FOREIGN KEY ("workspace_id","project_id","milestone_id") REFERENCES "public"."milestones"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milestone_dependencies" ADD CONSTRAINT "milestone_dependencies_scoped_parent_fk" FOREIGN KEY ("workspace_id","project_id","depends_on_milestone_id") REFERENCES "public"."milestones"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_dependencies" ADD CONSTRAINT "task_dependencies_scoped_task_fk" FOREIGN KEY ("workspace_id","project_id","task_id") REFERENCES "public"."tasks"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_dependencies" ADD CONSTRAINT "task_dependencies_scoped_parent_fk" FOREIGN KEY ("workspace_id","project_id","depends_on_task_id") REFERENCES "public"."tasks"("workspace_id","project_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE TRIGGER milestone_dependencies_canonical_read_only BEFORE UPDATE OR DELETE ON milestone_dependencies FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER task_dependencies_canonical_read_only BEFORE UPDATE OR DELETE ON task_dependencies FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
