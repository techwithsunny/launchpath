# ADR 0010: Vercel and Neon release topology

- Status: Accepted for public portfolio beta
- Date: 2026-08-23
- Packet: WP-7.4
- Supplements: ADR 0005 and ADR 0006

## Context

LaunchPath now has measured Node.js, Next.js, PostgreSQL, preview, health,
scheduled-cleanup, and public-release requirements. The beta needs automatic
pull-request previews, a production branch, source-commit visibility, managed
PostgreSQL, and a protected promotion path without moving provider types into
domain policy.

## Decision

Use Vercel’s Node.js Next.js runtime and GitHub integration for branch/PR
preview deployments and production builds from `main`. Gate production promotion
on the existing GitHub CI/security evidence and the repository’s production
release smoke. Use the Vercel system commit SHA as the deployment source
identifier.

Use Neon PostgreSQL through its pooled `DATABASE_URL`, with an isolated Neon
branch for previews and the production branch only for protected production.
Migrations and canonical synthetic seeds are explicit pre-promotion operations,
never an application-build side effect. Use a Vercel Cron protected by
`CRON_SECRET` for idempotent sandbox cleanup.

The beta has no public upload mutation route, so hosted object storage is not a
release dependency. Keep public uploads disabled. Before enabling them, add an
S3-compatible encrypted, expiring adapter and make storage a required readiness
component; the local filesystem adapter remains development-only.

## Consequences

- Every PR can receive a commit-specific preview when the private repository is
  connected to Vercel; each preview uses isolated database state.
- Production can be associated with a reviewed Git commit and checked through
  the public case-study deployment record.
- Vercel and Neon account configuration, secrets, domain ownership, deployment
  checks, and environment protection remain external release state and are not
  represented as complete by repository configuration alone.
- Reverting or promoting a prior Vercel deployment can roll back application
  code; schema reversal still follows the compensating-migration/restore
  runbook.

## Evidence

Vercel documents Git-based preview/production deployments, deployment checks,
cron authorization via `CRON_SECRET`, and the `VERCEL_GIT_COMMIT_SHA` system
variable. Neon documents Vercel environment integration, preview branches, and
pooled connection strings for serverless workloads.

- https://vercel.com/docs/git
- https://vercel.com/docs/deployment-checks
- https://vercel.com/docs/cron-jobs/manage-cron-jobs
- https://vercel.com/docs/environment-variables/system-environment-variables
- https://neon.com/docs/guides/vercel-manual
- https://neon.com/docs/connect/connection-pooling
