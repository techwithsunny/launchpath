# Database operations

WP-0.4 uses PostgreSQL 18.6, Drizzle ORM, SQL migrations, and Postgres.js. The
local and integration-test image is pinned to the official PostgreSQL
18.6/Alpine 3.24 multi-architecture digest.

## Local database

Docker Desktop or another compatible Docker engine is required.

```bash
pnpm db:up
DATABASE_URL=postgresql://launchpath:launchpath_local_only@localhost:54329/launchpath pnpm db:migrate
DATABASE_URL=postgresql://launchpath:launchpath_local_only@localhost:54329/launchpath pnpm db:seed
pnpm db:down
```

The credentials are visibly local-only. Do not reuse them outside development.
`db:down` stops the service without deleting its named volume.

`db:seed` installs the visibly fictional Juniper Metrics portfolio project in a
single transaction. It is idempotent and verifies its recorded seed version and
checksum on every subsequent run. Database triggers make the canonical project,
workstreams, stakeholders, milestones, tasks, and risks read-only.

Audit events require both workspace and project scope. The project-scoped index
orders by timestamp and then stable event identifier. An append-only trigger
rejects updates and deletes, while database checks accept only the documented
public summary fields with scalar or scalar-array values. The application
repository applies the same redaction policy before insertion.

## Migrations

Generate an intentional migration after changing `db/schema.ts`:

```bash
pnpm db:generate --name concise_change_name
```

Review the SQL and Drizzle snapshot before committing. Integration tests start
an empty PostgreSQL container and apply every committed migration in order.

## Exercised backup, restore, and cleanup

Run the non-production exercise against the visibly local-only Compose database:

```bash
pnpm ops:exercise
```

The script starts the pinned database, applies every migration, installs both
canonical synthetic seeds, creates a custom-format backup, restores it into the
explicit `launchpath_restore_check` database, verifies seed evidence, runs
expired-sandbox cleanup, drops only the restore-check database, and removes its
temporary backup. It leaves the normal local database running and intact.

Run this exercise before a release that changes migrations or recovery
procedures. A hosted provider still needs its own encrypted-backup, retention,
access, and restore evidence before LaunchPath accepts non-demo data.

## Rollback strategy

Committed migrations are forward-only. Before deployment, take a verified backup
and test the migration against a restored copy. If a release must be reversed:

1. roll back application code only when it remains compatible with the migrated
   schema;
2. otherwise write and test a compensating forward migration;
3. restore the pre-migration backup only for destructive or unrecoverable data
   faults, following an explicit incident decision.

For disposable local or test databases, recreating the empty database and
reapplying migrations is the supported reset. A compensating migration must pass
the empty-database test and this restore exercise before deployment.
