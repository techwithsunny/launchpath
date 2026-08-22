# ADR 0002: PostgreSQL and data boundaries

- Status: Accepted
- Date: 2026-08-22
- Packet: WP-0.2

## Context

LaunchPath is relational, audit-heavy, and tenant-scoped. It needs constraints,
transactions, explicit migrations, and deterministic query boundaries without
coupling domain contracts to an ORM or managed database vendor.

## Decision

Use PostgreSQL for durable relational data and Drizzle for schema definitions,
typed queries, and SQL migrations. Application repository interfaces require a
`workspaceId`; implementations apply that scope in every tenant-owned query.
Drizzle and PostgreSQL types remain inside `db/` and adapter implementations.

WP-0.4 will pin the database and Drizzle versions, add a reproducible local
PostgreSQL service, define migrations, and test isolation and transactions. A
managed PostgreSQL vendor is not selected until deployment requirements exist.

## Consequences

- Relational constraints and same-database transactions can enforce core
  invariants.
- The hosted provider can change without changing domain contracts.
- Local and hosted PostgreSQL versions must be compatible and recorded.
- Cross-workspace failures are tested at repository boundaries, not left to UI
  filtering.
