# ADR 0013: Better Auth sessions in LaunchPath Postgres

- Status: Accepted
- Date: 2026-08-25
- Packet: WP-9.1
- Supersedes the deferred provider decision in ADR 0003

## Context

Authenticated workspace work is now approved. The deployed Vercel project is
already connected to Neon Postgres. LaunchPath needs mature credential hashing,
session rotation, CSRF/origin protection, and request limiting without allowing
an identity library to decide workspace membership, role permissions, or
deterministic domain transitions.

The Neon Auth SDK was evaluated first because the database integration had been
enabled, but its current package pulled AGPL-licensed client/database packages
into the production dependency graph. That conflicts with the repository's
approved dependency-license policy. The stable Better Auth core provides the
needed server behavior with an MIT-licensed graph and a Drizzle adapter.

## Decision

Use exactly `better-auth@1.7.32` with email/password enabled and its Drizzle
adapter over LaunchPath's existing Neon Postgres connection. Store credential
hashes, sessions, verifications, and database-backed request-limit counters in
dedicated `auth_*` tables. Better Auth uses scrypt for password hashing;
LaunchPath never reads or writes a plaintext credential.

Instantiate the library only inside `adapters/auth/`. Validate `DATABASE_URL`,
the application base URL, and a minimum 32-character `BETTER_AUTH_SECRET` before
creating the adapter. Private pages consume a provider-neutral application
session; Better Auth values and types do not enter `domain/`.

LaunchPath owns authorization. An auth user ID maps into an application
principal namespace, then WP-9.2 resolves the application user, current
workspace membership, and role from LaunchPath tables. Every private read and
write must still require an explicit workspace scope. Identity alone grants no
workspace access.

Missing configuration leaves public routes operational and makes private entry
unavailable. Partial or malformed configuration fails closed. Return paths are
restricted to local absolute paths. Errors shown to a visitor are generic and
provider responses are never logged with email, credential, or session content.

## Consequences

- Authentication data stays in the same Neon Postgres operational boundary as
  application data while remaining in dedicated tables.
- Vercel preview deployments need `DATABASE_URL`, `BETTER_AUTH_URL`, and a
  stable environment-specific `BETTER_AUTH_SECRET` before private flows work.
- Database-backed rate limits are shared across serverless instances. The v1
  release gate must still verify edge/provider abuse controls in production.
- Sign-up currently proves account control through possession of the password,
  not verified email. Email verification and password-reset delivery require an
  approved outbound-email provider packet before a customer-data release.
- Replacing Better Auth requires only a new adapter and ADR while application
  sessions, memberships, permission policy, and domain behavior remain stable.
