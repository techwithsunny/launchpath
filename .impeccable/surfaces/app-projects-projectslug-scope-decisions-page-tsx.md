---
version: 1
slug: 'app-projects-projectslug-scope-decisions-page-tsx'
primary_target: 'app/projects/[projectSlug]/scope-decisions/page.tsx'
related_targets: ['app/projects/[projectSlug]/discovery/page.tsx']
---

## Scope and mode

Read-only Juniper scope baseline and change-control view at
`/projects/juniper-metrics/scope-decisions`. Operate/read inside the established
LaunchPath implementation-ledger world.

## Audience and job

An implementation lead or reviewer needs to confirm what the current immutable
baseline includes, who owns each in-scope item, how requirements are covered,
and which approved change produced the current version.

## Action and proof

Primary action: follow a scope item to its requirement evidence and inspect the
approval that advanced the baseline. Proof: immutable version history,
owner-or-exception state, scope types, requirement links, schedule/effort/risk
impact, explicit approval statement, and linked source/result versions.

## Constraints

Published baselines cannot be edited in place. Change approval creates a new
version plus append-only approval and audit evidence. Every in-scope item has an
owner or documented exception. All records are fictional, canonical, and
read-only. Support 360 px, high zoom, keyboard, and reduced motion.

## Direction

Extend the evidence dossier into a scope baseline book. A strong baseline cover
states version and immutable publication. The scope ledger then privileges the
statement, owner, type, and requirement trace. The approved change is shown as a
version bridge rather than a detached activity card. The future decision log
remains honestly planned.

## Unresolved

Configuration decisions arrive in WP-2.4. Authenticated baseline publication,
private changes, and approval mutation controls remain planned.
