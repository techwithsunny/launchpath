# ADR 0005: Hosting topology

- Status: Accepted; hosting vendor deferred
- Date: 2026-08-22
- Packet: WP-0.2

## Context

LaunchPath will need preview deployments and a public production environment,
but the current foundation has no database, object storage, background work, or
runtime service-level requirements from which to choose a vendor responsibly.

## Decision

Build for the standard Node.js Next.js runtime and a portable deployment
topology: web application, PostgreSQL, object storage, and later background
workers are independently replaceable services. Avoid Edge-only APIs in domain
and application code. Configuration enters through validated environment
boundaries, and deployments identify their source commit.

Select the production host in WP-7.4 after measuring preview, region, runtime,
network, observability, cost, and rollback requirements. Until then, no hosting
SDK or platform configuration is added.

## Consequences

- Development remains usable without a cloud account.
- A conventional Node host or container platform remains possible.
- A provider-specific deployment adapter or configuration may be added later
  without entering `domain/`.
- Preview deployments and production environments remain planned, not current.
