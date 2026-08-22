# Architecture

LaunchPath separates deterministic policy from delivery and provider details:

```text
app/          route and page composition
modules/      planned application use cases by capability
domain/       pure policies, contracts, transitions, and calculations
db/           planned Drizzle schema, migrations, and scoped repositories
adapters/     planned provider implementations behind application ports
components/   planned shared accessible interface primitives
```

Code in `domain/` may depend only on other pure domain code. Untrusted inputs
will be validated before reaching application or domain logic. Future queries
must require an explicit workspace identifier, and meaningful mutations will
write their audit event in the same transaction where possible.

Accepted and proposed choices are indexed in `adr/README.md`. An ADR records why
a boundary exists; it does not make an unimplemented provider or workflow
available.
