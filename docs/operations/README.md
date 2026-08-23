# Operations

- [Database setup, migration, backup, and restore](database.md)
- [Abuse response](abuse-response.md)
- [Security incident response](incident-response.md)

LaunchPath has no hosted runtime, database, object store, background worker, or
production data in WP-0.2. Current operations are limited to local development
and GitHub Actions verification.

## Current checks

Run `pnpm verify` with the exact Node.js and pnpm versions in `package.json`.
GitHub Actions runs the same formatting, linting, dependency-licence,
type-checking, unit-test, and production-build commands. Dependabot proposes
lockfile-backed dependency and GitHub Actions updates. A separate workflow scans
committed history for verified secrets. CodeQL is configured to run when
repository visibility and the GitHub plan support it; ESLint and TypeScript
provide static analysis while the repository is private.

Security reports follow `SECURITY.md`. Secrets and real customer data must not
be committed. Hosted deployment, production backup and restoration, object
expiry, and incident procedures remain planned for their roadmap packets.

The current PostgreSQL development, migration, test, and rollback procedure is
documented in [database.md](database.md). Hosted database operations, production
backups, and restoration remain planned.
