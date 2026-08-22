# Juniper synthetic CSV fixtures

Every value is fictional. `.example` domains are reserved for documentation and
cannot be used as production mail domains.

Documented edge cases:

- Organisations: `ORG-003` has an optional blank domain.
- Contacts: `CON-002` contains a valid UTF-8 diacritic.
- Deals: `DEAL-002` has a non-ISO date and `DEAL-003` has a non-numeric amount.
- Locations: `LOC-003` has an optional blank region.
- Users: `USR-003` uses an upper-case boolean token for normalisation testing.

The raw rows are fixture files only. Durable database records store metadata,
checksums, schema definitions, and expiry—not arbitrary uploaded rows.
