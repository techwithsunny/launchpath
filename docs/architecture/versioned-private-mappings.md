# Versioned private mappings

WP-10.2 turns the existing deterministic public mapping engine into an
authenticated private-workspace authoring workflow. It does not create a
validation run, migration approval, or simulated import.

## Version pins

Every mapping version identifies:

- one workspace and private project;
- one validated upload identifier and exact SHA-256 checksum;
- one immutable published target-schema record and version number;
- one immutable mapping-set record and version number; and
- transform policy version `1`.

The application re-reads the active encrypted object through the provider
adapter before preview or publication, recomputes its checksum, and parses at
most 20 rows. Raw rows and source-field names do not enter an audit event.
Expiry, deletion, a missing object, a checksum mismatch, or cross-workspace
scope makes the source unavailable.

## Lifecycle and immutability

Target schemas and mapping sets use `draft → published → superseded`.
Publication supersedes the prior published version in the same transaction.
Corrections clone immutable evidence into a newly numbered draft. Repository
guards require an optimistic record version, and PostgreSQL triggers prevent
updates or deletion of published/superseded schema content and mapping rules.

Meaningful mutations and their allowlisted audit summaries share one database
transaction. Audit summaries contain only the resulting status and immutable
domain version—not optimistic record counters, filenames, object keys, raw
values, source columns, rule configuration, or signed URLs.

## Deterministic rule boundary

The editor supports direct copy, rename, fixed value, date normalisation, enum
mapping, concatenate, split, trim, case normalisation, and lookup against an
explicitly synthetic bounded table. Publication fails before state changes when
a required target is unmapped, a target or source field is absent, a reference
target is inaccessible, a rule is invalid, the schema is not published, the
upload checksum differs, or the optimistic version is stale.

Preview output carries per-field source names and values, applied rule ID, kind,
and version. Identical upload checksum, schema version, mapping version, policy
version, and bytes produce identical preview output.

## Deferred behavior

WP-10.3 owns immutable validation and reconciliation runs plus approve/reject
evidence. WP-10.5 alone owns simulated-import execution. The WP-10.2 page labels
this boundary and provides no route that can call or mutate a customer system.
