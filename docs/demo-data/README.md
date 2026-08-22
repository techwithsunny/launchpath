# Demo-data contract

All LaunchPath fixtures, screenshots, tests, examples, and seed records must be
visibly fictional and synthetic.

- Do not derive records from real customers, employers, private emails, or
  proprietary processes.
- Use reserved example domains such as `example.com` when an address is needed.
- Never store API keys, live credential values, session tokens, or copied
  production payloads.
- Canonical public seeds are read-only.
- Future sandbox changes must remain isolated, expiring, and resettable without
  changing canonical records.
- Test fixtures should make their fictional status obvious in names or nearby
  metadata.

## Canonical public seed

Juniper Metrics is the first implemented canonical public seed. Juniper Metrics,
RelayCRM, every person, date, record, and outcome in the fixture are fictional
and synthetic. Northstar Freight remains planned.

The seed has a stable identifier, integer version, and SHA-256 checksum. Running
it repeatedly is safe: the first run applies all records in one transaction and
later runs verify the recorded version and checksum without duplicating data.

```bash
DATABASE_URL=postgresql://launchpath:launchpath_local_only@localhost:54329/launchpath pnpm db:seed
```

Canonical project and child records are protected by database triggers. A demo
or future sandbox must create isolated records instead of modifying the public
source fixture.
