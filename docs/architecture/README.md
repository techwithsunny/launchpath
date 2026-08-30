# Architecture

LaunchPath separates deterministic policy from delivery and provider details:

```text
app/          route and page composition
modules/      application-owned use-case and repository contracts
domain/       pure policies, contracts, transitions, and calculations
db/           Drizzle schema, migrations, and scoped PostgreSQL adapters
adapters/     planned provider implementations behind application ports
components/   planned shared accessible interface primitives
```

Code in `domain/` may depend only on other pure domain code. Its current
contracts define branded identifiers, timestamps, workspace scope, optimistic
versions, audit metadata, typed errors, permission-policy interfaces, core state
machines, and the readiness-policy schema. Untrusted inputs will be validated
before reaching application or domain logic. Current project repositories
require explicit workspace scope, tenant-consistent foreign keys prevent
cross-workspace references, and meaningful mutations write their append-only
audit event in the same PostgreSQL transaction.

Accepted and proposed choices are indexed in `adr/README.md`. An ADR records why
a boundary exists; it does not make an unimplemented provider or workflow
available.

The authenticated data-migration boundary is documented in
[`versioned-private-mappings.md`](./versioned-private-mappings.md). It records
the WP-10.2 schema and mapping lifecycle. The exact-pinned, append-only WP-10.3
run and approval boundary is documented in
[`immutable-private-validation.md`](./immutable-private-validation.md). Their
controlled WP-10.5 consumer is documented in
[`private-import-export-lifecycle.md`](./private-import-export-lifecycle.md).

The authenticated integration evidence boundary is documented in
[`private-integration-readiness.md`](./private-integration-readiness.md). It
defines the credential-free plan editor, deterministic ten-check fixture runner,
exact evidence pins, immutable history, and explainable current/stale readiness
policy delivered by WP-10.4.
