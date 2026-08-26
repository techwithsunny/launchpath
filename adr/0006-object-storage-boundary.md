# ADR 0006: Object-storage boundary

- Status: Superseded for hosted private uploads by ADR 0014; local boundary
  retained
- Date: 2026-08-22
- Packet: WP-0.2

## Context

Future CSV uploads need bounded, encrypted, expiring storage. Raw uploaded rows
must not become arbitrary relational columns, and storage-provider types must
not define application behaviour.

## Decision

Introduce an application-owned object-store port when uploads enter scope. It
will accept opaque object keys and bounded streams and support put, read,
delete, and expiry metadata. A local development adapter and an S3-compatible
hosted adapter will implement the port. Filenames remain display metadata and
never become paths or object keys.

Select a hosted provider when WP-3.1 defines size, retention, region,
encryption, and cleanup requirements. Store no credentials or signed URLs in
domain or audit records.

WP-3.1 now defines a provider-neutral expiring-object-store port and a local
filesystem adapter for development. Hosted selection remains deferred behind a
factory interface. The sandbox contract accepts only UTF-8 CSV, uses a 5 MB
limit, stores under opaque keys, records SHA-256 checksum metadata, and expires
objects after 24 hours by default. Filenames remain display metadata only.

WP-10.1 selects a private S3-compatible store in ADR 0014. The application-owned
port and local adapter remain; hosted credentials, SDK types, presigned URLs,
and lifecycle details stay inside the S3 adapter.

## Consequences

- Upload workflows can be tested without a cloud account.
- Provider SDK types remain at the adapter boundary.
- Expiry requires both storage lifecycle policy and application cleanup
  evidence.
- The relational database stores metadata and reconciliation results, not raw
  arbitrary upload rows.
