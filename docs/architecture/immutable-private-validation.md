# Immutable private validation and reconciliation

WP-10.3 adds reproducible validation evidence to authenticated, fictional
private projects. It does not execute an import, call a customer system, or add
integration readiness behavior.

## Exact lineage

Every private run stores the workspace and project scope plus the exact upload
identifier, SHA-256 checksum and record version; target-schema identifier,
domain version and record version; mapping identifier, domain version and record
version; transform-policy version; target-field validation-policy version;
validator version; configured byte, row, column, rule, issue, preview and cell
limits; actor; start/completion timestamps; and a SHA-256 digest of the complete
deterministic evidence envelope.

The application re-reads the encrypted object, recomputes the checksum, parses
the complete CSV inside the recorded bounds, and compares the parsed row count
with upload evidence. Persistence then locks and rechecks the upload, mapping,
schema, versions, status and expiry. Any mismatch saves nothing.

## Deterministic evidence

Validator policy v1 derives only rules justified by immutable published
metadata: required flags and declared scalar/email types come from the schema;
enum and synthetic-reference membership come from the exact mapping policy.
Published target fields carry bounded validation-policy v1 metadata for explicit
uniqueness, “requires field when present” relationships, and not-equal business
rules. The builder never infers policy from names such as `email`, `*_id`,
`owner_id` or `reviewer_id`. Empty optional values bypass non-required
validators only inside this private schema-aware run. Date, enum, lookup, and
other row-level transform failures become blocking, fixed-message, redacted
issues tied to the semantic validator; they reject that row without aborting or
exposing cell data.

The object read and complete CSV parse consume only the pinned byte, row, column
and cell bounds; no ambient configuration or hardcoded parser limit sits outside
the digest. The engine precomputes uniqueness indexes and stops before
allocating beyond 20,000 issues, keeping the 20,000-row/250-rule contract
bounded. Private issues store only row number, field key, rule reference,
severity, deterministic generic message and one fixed `[empty]` or `[redacted]`
marker. Uploaded cell content is never persisted or returned. Repository reads
aggregate counts but queries and serializes at most 20 redacted issue metadata
records per run and 25 runs per cursor page. Exact severity aggregates disclose
truncation, and a scoped ordering cursor keeps older evidence discoverable.
Issue inserts are chunked to 250 rows inside the same transaction, below
PostgreSQL bind limits. Raw rows, object keys, filenames and source columns
never enter issue responses or audit summaries.

## Reconciliation and decisions

Accepted, rejected and intentionally skipped rows are mutually exclusive and
must sum to input rows. Duplicate, warning, exception and blocking-row counts
are annotations or subsets, each bounded by the input; they are never added to
the partition. PostgreSQL checks enforce the equation and bounds.

Runs, rules, issues, previews and decisions are append-only at the database
boundary. A rerun creates new identifiers and preserves earlier evidence. An
owner or implementation lead may append one approve or reject event with an
explicit statement. Approval rechecks that the exact pinned source remains
accessible and current, reconciliation is balanced, and no blocking row remains.
Persistence independently recomputes the evidence digest and derives issue and
row aggregates before inserting anything. Decision reads also check persisted
blocking issues rather than trusting preview totals alone. Only that preview
receives an `eligible_for_simulated_import` marker. WP-10.5 alone may consume it
and record simulated-import execution or outcome.

## Transaction and tenant boundary

All repository methods require `workspaceId` and `projectId`; every query and
join repeats both predicates, with scoped composite foreign keys as defence in
depth. Run + reconciliation preview + redacted audit and decision + redacted
audit each commit in one PostgreSQL transaction. Canonical public projects fail
closed before insertion. New private decision inserts require actor, run and
digest lineage; a composite preview/run foreign key and insert trigger verify
the run and digest match the immutable preview. Historical null-lineage rows and
canonical public seed inserts remain compatible. New non-canonical run inserts
additionally pass a database trigger requiring the complete v1 lineage and exact
bounded execution-policy pins; historical rows are not rewritten.
