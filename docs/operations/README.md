# Operations

- [Database setup, migration, backup, and restore](database.md)
- [Abuse response](abuse-response.md)
- [Security incident response](incident-response.md)
- [Observability, health checks, and runtime triage](observability.md)
- [Deployment, promotion, smoke, and rollback](deployment.md)

LaunchPath uses Vercel and Neon for the synthetic-data deployment. WP-10.1 adds
an optional, fail-closed private S3-compatible dependency for authenticated
fictional CSV uploads. Runtime contracts distinguish the application,
PostgreSQL, private object storage, and cleanup worker. Missing credentials fail
closed. Configured credentials without a retained control-review identifier
report storage as degraded and pause only new reservation/grant issuance;
completion, deletion, and cleanup remain available for existing reservations. A
healthy state also requires the live reachability probe.

## Current checks

Run `pnpm verify` with the Node.js version in `.nvmrc` and the pnpm version in
`package.json`. GitHub Actions runs the same formatting, linting,
dependency-licence, type-checking, unit-test, and production-build commands.
Dependabot proposes lockfile-backed dependency and GitHub Actions updates. A
separate workflow scans committed history for verified secrets. CodeQL is
configured to run when repository visibility and the GitHub plan support it;
ESLint and TypeScript provide static analysis while the repository is private.

Security reports follow `SECURITY.md`. Secrets and real customer data must not
be committed. Hosted telemetry export and provider alerts remain deployment
decisions.

The PostgreSQL development, migration, exercised backup/restore, and rollback
procedure is documented in [database.md](database.md).
