CREATE TYPE "public"."task_kind" AS ENUM('delivery', 'customer-action', 'decision');--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "kind" "task_kind" DEFAULT 'delivery' NOT NULL;--> statement-breakpoint
CREATE FUNCTION prevent_canonical_project_update() RETURNS trigger AS $$
BEGIN
	IF OLD.is_canonical_seed THEN
		RAISE EXCEPTION 'canonical public projects are read-only';
	END IF;

	IF TG_OP = 'DELETE' THEN
		RETURN OLD;
	END IF;

	RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER implementation_projects_canonical_read_only
	BEFORE UPDATE OR DELETE ON "implementation_projects"
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_update();--> statement-breakpoint
CREATE FUNCTION prevent_canonical_project_record_mutation() RETURNS trigger AS $$
DECLARE
	old_is_canonical boolean := false;
	new_is_canonical boolean := false;
BEGIN
	IF TG_OP IN ('UPDATE', 'DELETE') THEN
		SELECT is_canonical_seed INTO old_is_canonical
		FROM implementation_projects
		WHERE workspace_id = OLD.workspace_id AND id = OLD.project_id;
	END IF;

	IF TG_OP IN ('INSERT', 'UPDATE') THEN
		SELECT is_canonical_seed INTO new_is_canonical
		FROM implementation_projects
		WHERE workspace_id = NEW.workspace_id AND id = NEW.project_id;
	END IF;

	IF old_is_canonical OR new_is_canonical THEN
		RAISE EXCEPTION 'canonical public project records are read-only';
	END IF;

	IF TG_OP = 'DELETE' THEN
		RETURN OLD;
	END IF;

	RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER project_workstreams_canonical_read_only
	BEFORE INSERT OR UPDATE OR DELETE ON "project_workstreams"
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER stakeholders_canonical_read_only
	BEFORE INSERT OR UPDATE OR DELETE ON "stakeholders"
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER milestones_canonical_read_only
	BEFORE INSERT OR UPDATE OR DELETE ON "milestones"
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER tasks_canonical_read_only
	BEFORE INSERT OR UPDATE OR DELETE ON "tasks"
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();--> statement-breakpoint
CREATE TRIGGER risks_canonical_read_only
	BEFORE INSERT OR UPDATE OR DELETE ON "risks"
	FOR EACH ROW EXECUTE FUNCTION prevent_canonical_project_record_mutation();
