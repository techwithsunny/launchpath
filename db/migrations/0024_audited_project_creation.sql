ALTER TABLE "implementation_projects" ADD COLUMN "slug" varchar(80);--> statement-breakpoint
ALTER TABLE "implementation_projects" ADD COLUMN "source_template_version_id" text;--> statement-breakpoint
ALTER TABLE "implementation_projects" ADD COLUMN "created_by_user_id" text;--> statement-breakpoint
ALTER TABLE "implementation_projects" ADD CONSTRAINT "implementation_projects_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "implementation_projects" ADD CONSTRAINT "implementation_projects_workspace_template_version_fk" FOREIGN KEY ("workspace_id","source_template_version_id") REFERENCES "public"."project_template_versions"("workspace_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "implementation_projects" ADD CONSTRAINT "implementation_projects_workspace_slug_unique" UNIQUE("workspace_id","slug");