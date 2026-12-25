# Operations

- [Database setup, migration, backup, and restore](database.md)
- [Abuse response](abuse-response.md)
- [Security incident response](incident-response.md)
- [Observability, health checks, and runtime triage](observability.md)
- [Deployment, promotion, smoke, and rollback](deployment.md)

LaunchPath has no hosted runtime or production data. Local and preview-capable
operational contracts distinguish the application, PostgreSQL, object storage,
and worker, while unconfigured dependencies remain explicitly disabled.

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
