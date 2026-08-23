# Security incident response runbook

## Declare and contain

1. Open a private incident record. Do not use public issues for suspected
   vulnerabilities or sensitive evidence.
2. Name an incident lead, severity, affected commit/deployment, first-known
   time, affected surfaces, and current containment state.
3. Preserve logs and provider audit metadata without copying tokens, request
   bodies, uploaded files, or personal data into the incident record.
4. Disable or isolate the smallest affected capability. Rotate exposed secrets
   at the provider and invalidate affected sessions.

## Investigate

- Determine entry point, affected tenant/session scope, records accessed or
  mutated, audit integrity, object access, persistence, and whether canonical
  seeds or private workspaces crossed a boundary.
- Compare the deployed commit with `main`, CI evidence, migration state, and the
  public-beta threat model.
- Keep hypotheses labelled as hypotheses until supported by evidence.

## Eradicate and recover

Patch the root cause, add a regression test, run the full repository quality
gate, rehearse rollback, and deploy through the normal protected path. Verify
tenant isolation, audit continuity, cleanup, session expiry, headers, and rate
limits after recovery.

## Communicate and learn

Coordinate reporter acknowledgement and remediation privately. Notify affected
people only from verified facts and applicable legal guidance. Publish a
post-incident summary when safe, excluding exploit detail that creates ongoing
risk. Track every follow-up to an owner and due date.
