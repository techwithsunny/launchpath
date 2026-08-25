# Demo-data contract

All LaunchPath fixtures, screenshots, tests, examples, and seed records must be
visibly fictional and synthetic.

- Do not derive records from real customers, employers, private emails, or
  proprietary processes.
- Use reserved example domains such as `example.com` when an address is needed.
- Never store API keys, live credential values, session tokens, or copied
  production payloads.
- Canonical public seeds are read-only.
- Sandbox changes remain isolated, expiring, and resettable without changing
  canonical records.
- Test fixtures should make their fictional status obvious in names or nearby
  metadata.

## Canonical public seeds

Juniper Metrics and Northstar Freight are implemented canonical public seeds.
RelayCRM, every organisation, person, date, record, document, API, and outcome
in both fixtures are fictional and synthetic.

The seed has a stable identifier, integer version, and SHA-256 checksum. Running
it repeatedly is safe: the first run applies all records in one transaction and
later runs verify the recorded version and checksum without duplicating data.

```bash
DATABASE_URL=postgresql://launchpath:launchpath_local_only@localhost:54329/launchpath pnpm db:seed
```

Canonical project and child records are protected by database triggers. The
shipped disposable sandbox creates isolated, expiring session state instead of
modifying either public source fixture.
