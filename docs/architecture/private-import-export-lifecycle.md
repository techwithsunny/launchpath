# Private simulated import and interim export lifecycle

WP-10.5 completes the M10 private data path without becoming a production
integration or the M11 implementation handover. It deterministically consumes
approved evidence and produces short-lived fictional evidence files only.

## Exact simulated-import envelope

The repository locks and rechecks the scoped private project, approval, preview,
validation run, upload, published mapping, and published target schema inside
one transaction. The approval must be approved, eligible, balanced, clear,
unused, current, unexpired, and not superseded by any later run. The stored
result repeats every upload, schema, mapping, transform, validation, validator,
configured-limit, reconciliation, approval, and result pin needed to join back
to immutable source evidence. A database trigger independently enforces that
lineage, and the row cannot be updated or deleted.

Execution is policy v1 and result schema v1. It records accepted rows as
simulated, preserves intentional skips, writes a redacted audit event in the
same transaction, and has no provider client or network path.

## Interim evidence boundary

Two CSV shapes are allowlisted:

- data evidence contains simulated-import counts, timestamps, versions, and
  evidence digests;
- integration evidence contains only the finite integration type, criticality,
  readiness, exact fixture and runner pins, finite check type/outcome/evidence
  codes, and completion time. User-authored plan names and prose are excluded.

Neither shape contains raw uploaded rows, cell previews, object keys, internal
database identifiers, endpoints, authentication metadata, scopes, payload
schemas, owners, free-text dependency/rollback content, or credentials. Every
cell passes formula-prefix neutralisation and standard CSV quoting. A fixed
header states “FICTIONAL DATA ONLY” and “not an M11 implementation handover
brief,” followed by generated time, project slug/version, format version, and
limitations.

The pure builder enforces 500 records, 512 KiB, forty columns, fixed safe names,
and format version 1. PostgreSQL recomputes the manifest digest and resolves
every manifest pin to a scoped immutable simulated import or current integration
plan/run tuple. Creation is limited to ten artifacts per member/workspace hour.
A workspace-row lock serializes that limit across projects.

## Download and cleanup lifecycle

Artifacts use encrypted private object storage under a separate `exp_` opaque
key namespace. The browser receives a random `dl_` reference once; PostgreSQL
stores only its SHA-256 digest. Download is same-origin POST only and rechecks
current workspace membership, project scope, `available` state, fifteen-minute
expiry, stored byte count, content type, and checksum before returning a fixed
safe filename with `private, no-store`, `Pragma: no-cache`, and `nosniff`.

Creation first commits a durable `reserved` row and redacted audit, then writes
the object, then atomically finalizes `available`. A crash or uncertain write is
therefore always represented by an expiring cleanup candidate. Revoke and delete
fail closed before object deletion and write their redacted audit atomically.
Cleanup is idempotent, bounded, retried by the existing private-object cron
drain, and represents reserved, available, revoked, delete-pending, deleted,
expired, and cleanup-failed states explicitly. Audit summaries never contain
filenames, object keys, download references, source manifests, or raw content.
