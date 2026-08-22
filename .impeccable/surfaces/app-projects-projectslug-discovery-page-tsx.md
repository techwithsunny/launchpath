---
version: 1
slug: 'app-projects-projectslug-discovery-page-tsx'
primary_target: 'app/projects/[projectSlug]/discovery/page.tsx'
related_targets: ['app/projects/[projectSlug]/page.tsx']
---

## Scope and mode

Read-only canonical Juniper discovery workspace at
`/projects/juniper-metrics/discovery`, plus a reusable response editor that is
enabled only for an authorised sandbox copy. Operate/read inside the established
LaunchPath implementation-ledger world.

## Audience and job

An implementation lead or portfolio reviewer needs to verify how questionnaire
evidence became confirmed requirements, find clarification requests and prior
answers, and see which confirmed requirements still lack UAT coverage.

## Action and proof

Primary action: move from a requirement to its exact response source. Proof: the
versioned questionnaire, response state, clarification, superseded history,
owner, priority, acceptance criteria, source link, and coverage state remain
visible in one logical reading path.

## Constraints

All records are fictional and canonical. Public records are read-only and never
simulate persistence. A requirement source must be accessible, confirmed, and in
the same workspace/project. Support 360 px, high zoom, keyboard navigation,
screen readers, and reduced motion. Planned UAT records must stay labelled as
planned.

## Direction

Extend the implementation ledger into a discovery dossier. A concise cover
states the template version and evidence contract. A ruled response register
preserves current and superseded answers; the requirement ledger below uses
source backlinks and explicit coverage warnings rather than charts or generic
metric cards. Dense metadata is subordinate to the statement and acceptance
criteria.

## Unresolved

Authentication, sandbox creation, persisted mutations, attachments, UAT case
records, and downstream scope/decision links arrive in later packets.
