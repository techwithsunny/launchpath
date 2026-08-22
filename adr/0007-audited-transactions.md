# ADR 0007: Audited transactions

- Status: Accepted
- Date: 2026-08-22
- Packet: WP-0.2

## Context

Every meaningful LaunchPath mutation needs a durable explanation. Writing the
business change and audit event independently can produce unaudited state or an
event for a change that rolled back.

## Decision

Write a meaningful business mutation and its append-only audit event in the same
PostgreSQL transaction whenever both use the primary database. Expose an
application transaction helper that supplies scoped repositories and an audit
writer without exposing Drizzle transaction types to domain code.

Audit input includes actor, workspace, timestamp, reason, entity reference,
correlation ID, and redacted before/after summaries. Redaction happens before
persistence. External side effects use an outbox-style record in the same
transaction when they are later introduced.

## Consequences

- A successful transaction cannot contain the business change without its
  required audit event.
- Audit events are append-only; corrections are new events.
- Sensitive fields and uploaded rows never enter audit payloads.
- WP-0.4 must prove atomic success and rollback with an integration test.
