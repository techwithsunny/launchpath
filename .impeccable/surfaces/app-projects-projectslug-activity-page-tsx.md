---
version: 1
slug: 'app-projects-projectslug-activity-page-tsx'
primary_target: 'app/projects/[projectSlug]/activity/page.tsx'
related_targets:
  [
    'app/projects/[projectSlug]/activity/loading.tsx',
    'app/projects/[projectSlug]/records/[recordType]/[recordSlug]/page.tsx',
    'app/globals.css',
  ]
---

## Scope and mode

Read-only Juniper Metrics activity timeline and safe record references at
`/projects/juniper-metrics/activity`. Operate/read inside the established
LaunchPath implementation-ledger world.

## Audience and job

An implementation lead or portfolio reviewer needs to understand what changed,
who acted, when, why, and which public project record the event belongs to—then
verify the redacted before/after evidence without reading database-shaped data.

## Action and proof

Primary action: inspect the newest audit record and follow its safe entity
reference. Proof: every event includes actor, timestamp, reason, source,
correlation ID, and an allow-listed before/after change; events with equal
timestamps use a deterministic secondary order.

## Constraints

All records are fictional and canonical. History is append-only. Never expose
database entity IDs, secrets, hidden fields, raw rows, credentials, or links to
records outside Juniper. Keep correlation IDs visible because they are part of
the product audit contract. Support 360 px, high zoom, keyboard, and reduced
motion.

## Direction

Extend the project cover sheet into a chronological ruled ledger. A compact
activity cover establishes the immutable/synthetic contract; the event spine
then gives each record one numbered position, accountable actor, human action,
linked public record, reason, redacted delta, and correlation register. Wide
screens place context beside the change register; narrow screens fold the same
reading order into a single column. No analytics metrics or same-size cards.

## Unresolved

Authenticated/private activity, filters, pagination, exports, and mutable
project workflows remain planned.
