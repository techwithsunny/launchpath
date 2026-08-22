# ADR 0003: Authentication boundary

- Status: Accepted
- Date: 2026-08-22
- Packet: WP-0.2

## Context

The public demo needs account-free read access before private workspaces need a
real identity provider. Domain permissions must not depend on provider session
or token types.

## Decision

Define application-owned principals and permission inputs. A future
authentication adapter will translate provider identity into a trusted request
context containing principal ID, workspace memberships, authentication method,
and correlation ID. Route boundaries validate the session and membership before
calling application logic; domain policies receive only application-owned
values.

Support three conceptual principals: public visitor, anonymous demo session, and
authenticated workspace member. No authentication provider or SDK is adopted
until authenticated workspaces enter scope.

## Consequences

- Public canonical data can ship without a login dependency.
- Changing the identity provider does not alter permission policies.
- Authentication, workspace membership, and authorization remain distinct
  checks.
- Provider selection requires a later superseding or supplementary ADR covering
  cookies, CSRF, account lifecycle, and operational risk.
