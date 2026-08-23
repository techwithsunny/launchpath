# ADR 0011: Permission-aware evidence corpus

- Status: Accepted
- Date: 2026-08-23
- Packet: Optional WP-8.1

## Context

The deterministic product is complete enough to begin the explicitly approved
optional copilot foundation. Retrieval, grounding, and evaluation cannot be
credible if raw database content is sent directly to a model or if permissions
are applied after candidate evidence leaves its workspace boundary.

## Decision

Create an application-owned approved corpus. Each document is a canonical
plain-text representation of one LaunchPath entity or approved document version
and records workspace, project, entity type/ID/version, event/approval/index
timestamps, visibility, permission tags, content checksum, and internal source
path. Deterministic bounded chunks repeat the access and lineage metadata. The
database enforces at most one active version for each scoped entity.

All database reads require workspace and project scope. Active-candidate reads
join chunks to active documents and apply the application permission policy.
Superseded and deleted documents retain chunks only for scoped lineage and audit
inspection; they never appear in active candidates. Content changes require a
new monotonic entity version. Reindexing replaces only the scoped document’s
chunks and ingestion is idempotent by deterministic ID and checksum.

Store synthetic prompt-injection fixtures as explicitly marked untrusted corpus
documents. Their text is inert data and cannot alter deterministic readiness,
permissions, application state, or future retrieval policy.

Do not add embeddings, keyword/vector retrieval, reranking, prompt assembly,
answer generation, citations, or a UI in WP-8.1. Those require later packets and
their own evaluation evidence.

## Consequences

- Cross-workspace candidate enumeration fails closed at the SQL scope and again
  at the application access policy.
- Every chunk resolves to its original source path and record version, including
  after supersession or deletion.
- The corpus stores approved canonical evidence rather than arbitrary database
  dumps or uploaded rows.
- A future indexing provider can consume the application-owned chunk contract
  without defining permissions or lineage.
