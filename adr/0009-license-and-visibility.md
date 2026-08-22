# ADR 0009: License and repository visibility

- Status: Accepted
- Date: 2026-08-22
- Packet: WP-0.2

## Context

LaunchPath is intended to become a publicly reviewable software product and
portfolio project. Its code needs a clear reuse policy, while incomplete work
should remain private until its data and history have been reviewed.

## Decision

License original repository code under the MIT License. Keep the GitHub
repository private during construction. Make it public only after a secrets,
demo-data, dependency-license, and Git-history review and after the public demo
is working.

Third-party code, packages, fonts, icons, and assets retain their own licences
and must be reviewed before adoption. Synthetic demo content must not copy
proprietary customer material.

## Consequences

- The eventual public repository has a simple, permissive reuse grant.
- Private visibility is a release state, not a substitute for data safety.
- The public-release checklist must include licence and repository-history
  review.
- No visibility change or release is authorized by this ADR alone.
