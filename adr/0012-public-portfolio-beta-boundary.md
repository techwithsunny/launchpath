# ADR 0012: Public portfolio-beta boundary and release controls

- Status: Accepted
- Date: 2026-08-25
- Packet: v0.7.0-beta.1 release closure
- Supplements: ADR 0009, ADR 0010, and ADR 0011

## Context

Specification version 0.1 used “public beta” for both a public portfolio
demonstration and a later authenticated product. The roadmap delivered M0–M7 as
a safe portfolio application: two complete read-only fictional projects, pure
and versioned implementation policies, a controlled disposable sandbox, and a
public deployment. It did not schedule the full authenticated workspace, general
mutation, upload, notification, or hosted-telemetry product surface.

WP-8.1 was separately approved as an optional evidence-corpus foundation. It
does not provide retrieval, citations, evaluation, a user interface, or model
calls. Treating that foundation as a shipped copilot would overstate the
release.

The repository owner also explicitly selected private GitHub visibility. On the
current GitHub plan, required-reviewer and private-branch protection controls
are unavailable. The release therefore needs an honest control boundary rather
than claiming enforcement the provider does not supply.

## Decision

Define `v0.7.0-beta.1` as a **public portfolio beta**, not a multi-tenant SaaS
beta. Its current product surface is:

- public read-only canonical evidence for Juniper Metrics and Northstar Freight;
- controlled anonymous sandbox changes to mapping, UAT, and risk outcomes;
- deterministic readiness recalculation, session trace, reset, deletion, rate
  limiting, and expiry;
- public architecture, operations, limitations, and deployment evidence.

Defer authenticated private workspaces, user-created project templates,
role-based mutation routes, full editable project workflows, public CSV upload,
hosted object storage, richer analytics, notifications, durable hosted
telemetry, and WP-8.2/WP-8.3. This scope requires a new approved roadmap before
implementation and is not a condition of the portfolio-beta release.

Keep the GitHub repository private until the owner explicitly authorises a
visibility change. Technical source review requires repository access; the
public application must still identify its source commit and state this limit.

For this private portfolio release, use reviewed pull requests, green CI and
Security workflows, a Vercel production deployment from the exact `main` commit,
a hosted production release smoke, and an immutable annotated version tag with a
GitHub Release. Required-reviewer enforcement becomes mandatory before accepting
private multi-user data. Release-tag signing may be added when a signing
identity is configured; the v0.7 release must not claim a cryptographic
signature that does not exist.

## Consequences

- Specification version 0.2 and the roadmap distinguish shipped portfolio
  behaviour from planned product behaviour.
- The beta can be presented honestly without implying accounts, arbitrary
  uploads, general editing, live integrations, or AI functionality.
- Browser coverage must prove the controlled sandbox lifecycle and that the
  canonical seed remains unchanged.
- The lack of enforced private-repository review protection is a documented
  portfolio-stage limitation, not an acceptable control for a future customer
  product.
- A future commercial or authenticated beta requires a new security and
  operations review in addition to its product roadmap.
