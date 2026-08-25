# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

LaunchPath primarily serves implementation consultants and managers coordinating
SaaS onboarding. Solutions engineers, customer success managers, customer
project owners, system administrators, data owners, and executive sponsors
review or contribute evidence. Recruiters and hiring managers are also an
explicit public-demo audience evaluating Sunny Talwar's portfolio.

## Product Purpose

LaunchPath turns discovery answers into an agreed scope, configuration
decisions, validated data mappings, integration checks, UAT evidence, training
plans, adoption measures, risks, and an explainable go-live decision. A public
visitor should understand a realistic implementation story within five minutes
without creating an account or providing data.

## Positioning

LaunchPath is an implementation operating workspace, not a CRM, customer-success
platform, ETL engine, ticketing system, or general project manager. Its core
promise is to translate customer requirements into a configured, tested,
auditable SaaS implementation and make go-live readiness defensible.

## Operating Context

The product sits between commercial handoff and post-go-live adoption. Work
normally spans questionnaires, spreadsheets, implementation plans, decision
records, migration previews, integration evidence, UAT runs, training records,
risks, and sign-offs. The public experience uses explicitly fictional seeded
projects and exposes architecture, tests, and source materials for technical
review.

## Capabilities and Constraints

- The core product is deterministic and useful without AI; rules own validation,
  transitions, and readiness gates.
- Canonical public projects are read-only. Shipped sandboxes are isolated,
  disposable, resettable, and expiring.
- Public beta must not connect to production customer systems, retain
  credentials, send messages, or execute real migrations.
- Data mapping is preview-first, UAT requires evidence and retesting, approvals
  are append-only events, and readiness must expose all gates and caps.
- Tenant scope is explicit at every repository boundary, and meaningful
  mutations are committed with audit events.
- Vercel and Neon host the public portfolio beta. Better Auth is the approved
  credential/session library for private v1 workspaces behind an
  application-owned adapter. Hosted object storage, analytics, and
  error-monitoring providers remain deferred behind documented boundaries.

## Brand Commitments

The product name is LaunchPath. Its voice is calm, direct, evidence-led, and
honest about what is available versus planned. The interface must feel like an
implementation room rather than a generic analytics dashboard. It uses a
restrained neutral visual foundation with one confident accent, prioritises
project narrative over decorative charts, and uses motion only for orientation
and state change.

## Evidence on Hand

- `spec.md` is the product and technical source of truth.
- `roadmap.md` is the delivery sequence.
- The repository contains the M0–M7 public portfolio beta, deterministic domain
  policies, PostgreSQL migrations, both fictional seeds, the disposable sandbox,
  operations evidence, and GitHub Actions.
- Juniper Metrics and Northstar Freight are implemented canonical public seeds.
- Production runs on Vercel with Neon-backed sandbox persistence and identifies
  its source commit.
- No testimonials, production customer outcomes, commercial benchmarks, or real
  customer assets exist and none may be fabricated.

## Product Principles

1. Implementation evidence is more meaningful than status theatre.
2. Decisions, approvals, and changes remain traceable to people, reasons, and
   time.
3. Readiness is deterministic, versioned, explainable, and unable to hide
   critical gates.
4. The public demo is visibly fictional, safe, read-only, and honest about its
   limitations.
5. A visitor reaches a coherent implementation story quickly without losing
   technical depth.

## Accessibility & Inclusion

Core workflows must support keyboard navigation, screen readers, narrow screens
down to 360 px, 200% zoom, and reduced motion. Visible focus is required, and
status must never rely on colour alone.
