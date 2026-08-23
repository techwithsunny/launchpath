# ADR 0004: Anonymous demo sessions

- Status: Accepted
- Date: 2026-08-22
- Packet: WP-0.2

## Context

Visitors will eventually clone a canonical seed and try changes without an
account. Those changes must be isolated, expiring, rate-limited, and incapable
of mutating public seed records.

## Decision

Represent an anonymous demo session with a cryptographically random opaque
identifier stored in a secure, HTTP-only, same-site cookie. Persist only a
one-way hash of the identifier with creation, expiry, last activity, and reset
metadata. Default expiry is 24 hours.

A sandbox clone owns separate records linked to one session and one source seed
version. Canonical seed repositories reject mutations regardless of the caller.
Reset replaces only the session clone. The browser never stores project data or
database identifiers.

## Consequences

- A leaked database row does not contain a reusable browser token.
- Expiry and cleanup are server-owned and testable.
- Creating, resetting, and mutating sandboxes require rate limits and CSRF
  protection where relevant.
- WP-6.2 implements isolated snapshots, digested tokens, persisted creation
  limits, reset/delete, and idempotent expiry cleanup. WP-7.1 adds explicit
  same-origin mutation guards and production `__Host-` cookie naming.
