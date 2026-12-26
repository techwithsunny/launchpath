# LaunchPath implementation roadmap

**Companion document:** [spec.md](./spec.md)  
**Delivery model:** Small, testable Codex work packets  
**Suggested duration:** Eight focused weeks for one builder, adjustable to available time

## 1. How to use this roadmap with Codex

Implement one work packet at a time. A packet should normally become one small
pull request after the initial scaffold. Do not ask Codex to build the entire
product in one turn.

For every packet:

1. Read `spec.md` completely and the full current milestone.
2. Inspect the repository, Git status, open decisions, and existing tests.
3. Propose a concise file-level plan before editing.
4. Implement the smallest complete vertical outcome for that packet.
5. Add tests, seed changes, error states, and relevant documentation with the
   implementation.
6. Run the packet's verification commands.
7. Inspect the diff and preserve unrelated user changes.
8. Record a material specification change in an ADR.
9. Stop after the packet and report the next one; do not silently continue.

Reusable prompt:

```text
Implement work packet <ID> from LaunchPath/roadmap.md.

Read LaunchPath/spec.md and the complete roadmap milestone first. Inspect the
repository and uncommitted changes, then give me a concise file-level plan.
Implement only this packet with its tests, synthetic fixtures, error states,
accessibility requirements, and documentation. Do not add real customer data,
credentials, live integrations, or paid AI calls. Run the listed verification
commands, inspect the final diff, and report results, risks, ADR decisions, and
the exact next packet without starting it.
```

## 2. Delivery rules

- `main` remains runnable after every packet.
- Seed data is synthetic and clearly labelled fictional.
- Canonical demo projects are immutable through public routes.
- Domain rules are testable without the web framework or external services.
- Tenant/workspace scope is explicit in every repository query.
- Meaningful mutations and audit events commit together.
- Readiness scoring never depends on an LLM.
- File processing is bounded and test fixtures contain no private data.
- No live CRM, email, webhook, billing, or identity-system mutation exists in
  the public beta.
- Exact dependencies are pinned and updated intentionally.
- Accessibility and responsive behaviour are acceptance criteria, not polish
  deferred to the end.
- AI/RAG work does not begin until the deterministic implementation product is
  complete and approved.

## 3. Milestone overview

| Milestone | Demonstrable outcome | Target | Release state |
|---|---|---:|---|
| M0 | Professional repo, contracts, CI, architecture decisions | Week 1 | Complete |
| M1 | Public seeded project shell and implementation overview | Week 2 | Complete |
| M2 | Discovery-to-scope-to-decision traceability | Week 3 | Complete |
| M3 | CSV mapping, validation, reconciliation, migration preview | Week 4 | Complete as read-only canonical evidence |
| M4 | Integration readiness, UAT, defects, retests, sign-off | Week 5 | Complete as read-only canonical evidence |
| M5 | Explainable readiness, plan, risks, training, adoption | Week 6 | Complete |
| M6 | Second seed, sandbox mode, guided portfolio narrative | Week 7 | Complete |
| M7 | Security, accessibility, observability, deployment, case study | Week 8 | Complete with the v0.7 release closure |
| M8 | Optional evaluated RAG implementation copilot | After public beta | WP-8.1 complete; WP-8.2–8.3 deferred |
| M9 | Identity, tenancy, templates, and editable discovery/scope | v1 tranche 1 | Complete on `main` through PRs #38–#42 |
| M10 | Editable data, integration, and file workflows | v1 tranche 2 | WP-10.1–10.5 implemented; hosted release pending |
| M11 | Editable UAT, risk, sign-off, readiness, and handover | v1 tranche 3 | WP-11.1–11.6 implemented; hosted release pending |
| M12 | Invitations, notices, error reports, administration, and v1 gates | v1 tranche 4 | WP-12.1–12.5 implemented; hosted release pending |

### 3.1 Public portfolio-beta boundary

M0–M7 deliver the public portfolio beta defined in specification version 0.2.
Canonical project pages demonstrate complete, internally consistent evidence in
read-only form. The anonymous sandbox permits only controlled mapping, UAT, and
risk outcome changes, then recalculates readiness and records a session trace.
This release does not claim to be a multi-tenant commercial SaaS product.

The packet build lists below preserve the original implementation plan. Where a
packet describes general authorised editing, user-driven run creation, or a
full correction workflow, v0.7 ships the deterministic domain policy and the
canonical evidence surface only. Those mutation surfaces are transferred to the
post-beta product expansion below and are not claimed as current behaviour.

The separately approved authenticated roadmap now governs the product
expansion. M9 is released on `main`, and the code for M10, M11, and M12 is there
too but not switched on at the hosted site. The expansion covers:

- editable mapping, validation, integration, UAT, defect, sign-off, risk, and
  readiness workflows;
- private-workspace CSV upload with encrypted expiring hosted object storage;
- in-product notices and durable error reports. Richer analytics are not built.

M8 remains optional. WP-8.1 provides a permission-aware evidence corpus only;
WP-8.2 and WP-8.3 do not begin without explicit approval and a model/provider
ADR. None of this deferred scope blocks the public portfolio-beta release.

### 3.2 Authenticated v1 boundary

ADR 0012 required a separately approved roadmap before authenticated product
work. This version supplies that sequence. M9–M12 expand the product without
weakening the public portfolio boundary: public canonical seeds stay read-only,
private access always resolves both identity and workspace membership, and each
mutation remains explicitly workspace-scoped and audited.

The first release batch was exactly WP-9.1 through WP-9.5. PRs #38 through #42
were reviewed and merged to `main` in dependency order, so M9 is implemented and
released. Later packets remain planned, not shipped, until their individual
pull requests are accepted and merged.

## 4. M0 — Repository and domain foundation

### Objective

Create a GitHub-ready application foundation with explicit boundaries, stable
contracts, deterministic tests, and no speculative product UI.

### WP-0.1 — Bootstrap the repository

**Build**

- Initialise the existing `LaunchPath` directory as a Git repository.
- Pin Node.js and pnpm versions after checking current stable releases.
- Create a strict TypeScript Next.js application.
- Add formatting, linting, type-checking, unit-test, and production-build
  commands.
- Add Vitest and one domain test independent of Next.js.
- Add GitHub Actions running the same locked root commands.
- Add `.env.example`, `.gitignore`, editor settings, README, and concise
  repository-root `AGENTS.md`.
- Preserve `spec.md` and `roadmap.md` as source docs.

**Acceptance criteria**

- Clean install uses the lockfile.
- Format check, lint, type-check, test, and build pass.
- CI contains no secrets and uses least-privilege permissions.
- README describes only what exists today.
- The first test imports a pure domain module without starting a server.

### WP-0.2 — Architecture and repository hygiene

**Build**

- ADRs for stack, database, authentication boundary, demo-session model,
  hosting, object storage, audit transactions, and UI system.
- License decision, `CONTRIBUTING.md`, `SECURITY.md`, code of conduct, issue and
  pull-request templates.
- Dependency updates, secret scanning, static analysis, and private
  vulnerability reporting where the GitHub plan supports them.
- Documentation layout for product, architecture, operations, and demo data.

**Acceptance criteria**

- Every provider-dependent choice has an interface boundary or documented
  reason not to.
- Security reporting does not expose vulnerabilities publicly.
- Repository metadata uses LaunchPath naming consistently.

### WP-0.3 — Domain contracts and state machines

**Build**

- IDs, timestamps, workspace scope, optimistic versions, typed errors, and
  audit metadata.
- Project, response, decision, mapping, integration, UAT, defect, sign-off, and
  readiness states.
- Pure transition guards and permission-policy interfaces.
- Versioned readiness policy schema without the complete calculation yet.

**Acceptance criteria**

- Illegal transitions fail deterministic tests.
- Approval, pass, closure, and go-live invariants from the spec are covered.
- Contracts contain no ORM, framework, or provider SDK types.

### WP-0.4 — PostgreSQL schema and repository boundaries

**Build**

- Initial Drizzle schema and migrations for identity, workspace, customer,
  project, milestone, stakeholder, task, risk, and audit foundations.
- Repository interfaces requiring `workspaceId`.
- Transaction helper for mutation plus audit event.
- Seed-version table and deterministic ID/clock utilities.

**Acceptance criteria**

- Migrations apply from an empty database and rollback strategy is documented.
- Cross-workspace access tests fail closed.
- A business mutation and audit event are atomic.

### M0 exit gate

- Clean checkout installs, tests, and builds.
- CI is green.
- Domain contracts and core state transitions are stable enough for features.
- No real external integration or AI dependency exists.

## 5. M1 — Public project shell and first seed

### Objective

Give a visitor a polished, read-only Juniper Metrics project with a clear
implementation story and honest placeholder states.

### WP-1.1 — Application shell and design foundations

**Build**

- Responsive global and project navigation from the specification.
- Typography, spacing, colour, elevation, focus, status, and data-table tokens.
- Accessible page, panel, tab, drawer, dialog, form, table, badge, and empty/error
  primitives.
- Public landing page, product explanation, data-safety notice, and **About this
  build** placeholder.

**Acceptance criteria**

- Keyboard navigation and visible focus work across the shell.
- Layout works at 360 px, tablet, laptop, 200% zoom, and reduced motion.
- Status never relies on colour alone.

### WP-1.2 — Project overview vertical slice

**Build**

- Juniper customer, project, stakeholders, workstreams, milestones, tasks,
  risks, blockers, and activity seed.
- Overview with current phase, target date, owner, readiness placeholder,
  blockers, decisions due, customer actions, and milestone timeline.
- Server-side query boundary and typed view model.
- Loading, empty, unavailable, and not-found states.

**Acceptance criteria**

- Public visitor can open Juniper with no account.
- Seed is idempotent and explicitly fictional.
- Canonical public records cannot be mutated.
- Overview figures reconcile with detail records.

### WP-1.3 — Audit timeline and record references

**Build**

- Append-only audit storage and human-readable event rendering.
- Actor, timestamp, reason, entity reference, and correlation ID.
- Redacted before/after summaries.
- Links from overview events to record details.

**Acceptance criteria**

- Audit ordering is stable when timestamps match.
- Hidden fields and secrets cannot appear in event payloads.
- Public events link only within the public project.

### M1 exit gate

- A reviewer understands Juniper's objective, phase, actors, timeline, and
  blockers without reading documentation.
- Public read-only access and audit history are tested end to end.

## 6. M2 — Discovery, scope, and decisions

### Objective

Demonstrate how customer information becomes an approved, testable
implementation design.

### WP-2.1 — Questionnaire and confirmed requirements

**Build**

- Versioned questionnaire template and Juniper response seed.
- Response editor for authorised/sandbox users.
- Response status transitions and clarification workflow.
- Requirement creation, acceptance criteria, priority, owner, and source link.

**Acceptance criteria**

- A requirement cannot cite a missing or inaccessible source.
- Superseded responses remain visible in history.
- Uncovered confirmed requirements are clearly flagged.

### WP-2.2 — Structured process mapping

**Build**

- Process stages, actors, inputs, outputs, systems, pain points, and future-state
  notes.
- Current/future comparison for Juniper's lead-to-renewal flow.
- Requirement links from stages and pain points.

**Acceptance criteria**

- Process map remains usable without drag-and-drop.
- Screen-reader order matches logical process order.
- Deleted/reordered steps retain safe audit history.

### WP-2.3 — Scope baseline and change control

**Build**

- Scope item types and baseline publication.
- Immutable baseline versions.
- Change request with schedule/risk impact and approval events.
- Scope coverage view linked to requirements.

**Acceptance criteria**

- Published baselines cannot be edited in place.
- Change approval creates a new version and audit trail.
- Every in-scope item has an owner or documented exception.

### WP-2.4 — Configuration decision log

**Build**

- Options, rationale, impacted requirements, owner, due date, status, and
  append-only approval history.
- Juniper pipeline, lifecycle, territory, and duplicate-policy decisions.
- Decision-due indicators on overview.

**Acceptance criteria**

- Approval requires a permitted actor and explicit decision statement.
- Superseding a decision preserves the prior approval.
- A reviewer can traverse requirement → scope → decision in one interaction.

### M2 exit gate

- The Juniper demo provides a complete trace from discovery evidence to
  approved implementation decision.
- Requirements coverage and overdue decisions are tested and visible.

## 7. M3 — Data migration laboratory

### Objective

Deliver the strongest technical vertical slice: safe, deterministic CSV
mapping, validation, error resolution, and reconciliation.

### WP-3.1 — Target schemas and synthetic files

**Build**

- Versioned Organisation, Contact, Deal, Location, and User schemas.
- Synthetic Juniper source CSVs with documented edge cases.
- Upload adapter, limits, checksum, expiry metadata, and safe filename handling.
- Local storage adapter and hosted-object-storage interface.

**Acceptance criteria**

- Fixtures contain no real personal data.
- Invalid type, encoding, size, shape, or limits fail with useful errors.
- Raw contents never enter logs or audit summaries.

### WP-3.2 — Mapping editor and deterministic transforms

**Build**

- Source-to-target field mapping UI.
- Transform rules listed in the specification.
- Mapping-set versions and preview on bounded sample rows.
- Rule-level validation and examples.

**Acceptance criteria**

- The same input and mapping version produce the same output.
- Invalid transform composition fails before a run.
- Every transformed field explains its source and rules.

### WP-3.3 — Validation engine and issue workbench

**Build**

- Required, type, format, enum, uniqueness, reference, relationship, and
  business-rule validators.
- Streaming or bounded execution.
- Aggregated issue counts plus safe row-level preview.
- Issue filters, severity, disposition, and mapping-rule links.

**Acceptance criteria**

- Large fixtures remain inside documented memory/time limits.
- Row counts and issue totals are reproducible.
- Formula-like export values are escaped.

### WP-3.4 — Reconciliation and simulated migration approval

**Build**

- Accepted, rejected, skipped, duplicate, and warning totals.
- Reconciliation invariant and reasoned exceptions.
- Preview approval/rejection with immutable evidence.
- Juniper duplicate-domain blocker and resolved mapping version.

**Acceptance criteria**

- Unbalanced totals cannot be approved.
- Approval references exact file checksum, target schema, mapping, and validator
  versions.
- No code path sends records to an external production system.

### M3 exit gate

- A reviewer can inspect Juniper's preserved duplicate-resolution, validation,
  reconciliation, and approval history. The disposable sandbox can reintroduce
  or resolve the controlled mapping gate and show the readiness effect.
- Transformation and validation rules have high-value unit and integration tests.

## 8. M4 — Integrations, UAT, defects, and sign-off

### Objective

Show technical integration planning and evidence-based customer acceptance.

### WP-4.1 — Integration readiness workspace

**Build**

- Integration inventory and checklist fields from the specification.
- Deterministic mock API/webhook fixtures.
- Contract tests for happy path, malformed body, timeout, retry, duplicate,
  rate limit, and signature failure.
- Test evidence and readiness calculation per integration.

**Acceptance criteria**

- No credential value can be submitted or stored.
- Required failing check prevents Ready status.
- Retry and idempotency expectations are visible and tested.

### WP-4.2 — UAT suites and requirement coverage

**Build**

- UAT suites, cases, steps, expected results, owners, test data, and requirement
  links.
- Juniper's 18-case seed and coverage matrix.
- Run creation and immutable result events.

**Acceptance criteria**

- Case without requirement link requires an explicit exception.
- A rerun creates a new result rather than overwriting failure evidence.
- Coverage figures reconcile with confirmed requirements.

### WP-4.3 — Defects, retests, and exceptions

**Build**

- Defect severity, evidence, owner, fix target, resolution, and retest.
- Juniper role-permission failure and successful retest story.
- Approved known-issue exception flow.

**Acceptance criteria**

- Closed defect requires passing retest or approved exception.
- An open S1 is exposed as a hard future readiness gate.
- Evidence links are accessible and workspace scoped.

### WP-4.4 — Sign-off

**Build**

- Configurable required signers.
- Explicit sign-off statement, known issues, policy version, timestamp, and role.
- Rejection and superseding sign-off behaviour.

**Acceptance criteria**

- No sign-off can be inferred from a passed test or elapsed date.
- A material post-sign-off scope change invalidates affected sign-off according
  to documented policy.

### M4 exit gate

- Juniper demonstrates integration checks and a complete requirement → UAT →
  defect → retest → sign-off path.

## 9. M5 — Readiness and implementation operations

### Objective

Turn evidence into an explainable go-live recommendation and adoption plan.

### WP-5.1 — Versioned readiness engine

**Build**

- Pure calculation module for dimensions, points, not-applicable reasons, gates,
  caps, labels, and explanations.
- Stored immutable calculation inputs and result.
- UI that expands every dimension and supporting record.

**Acceptance criteria**

- Boundary, cap, denominator, missing-evidence, and conflicting-gate tests pass.
- The UI never shows an uncapped score as the final score.
- Recalculation identifies which changed records changed the result.

### WP-5.2 — Milestones, tasks, dependencies, risks, and blockers

**Build**

- Timeline with target, forecast, actual, dependency, and owner.
- Workstream task views.
- Risk probability, impact, trigger, mitigation, contingency, review, and owner.
- Overview rollups for overdue customer action and unowned critical risk.

**Acceptance criteria**

- Timeline status is derived from real records.
- Circular task dependencies are rejected.
- Critical unowned risk activates the correct gate.

### WP-5.3 — Training and adoption

**Build**

- Training assets, sessions, cohorts, attendance, completion, and feedback.
- Adoption definitions, baseline, target, owner, cadence, and measurements.
- Juniper cohorts and post-go-live sample trend.

**Acceptance criteria**

- Training completion and adoption are visually and mathematically distinct.
- Metrics show source and caveat.
- Requirement-to-training coverage is visible.

### WP-5.4 — Go-live record and handover export

**Build**

- Go/no-go recommendation, conditions, decision, actual go-live, and rollback
  reference.
- Printable implementation brief and safe CSV exports.
- Before/after Juniper readiness story.

**Acceptance criteria**

- Passing target date does not create a go-live record.
- Export matches stored versions and readiness explanation.
- Demo exports carry a prominent fictional-data label.

### M5 exit gate

- Juniper moves from blocked to ready through evidence, not manual score editing.
- A complete handover brief can be generated and verified.

## 10. M6 — Second seed, sandbox, and portfolio narrative

### Objective

Make LaunchPath genuinely useful as a public portfolio experience.

### WP-6.1 — Northstar Freight complex seed

**Build**

- Complete internally consistent records from discovery through readiness.
- 47,000-row results represented through synthetic summaries and bounded fixture
  files suitable for the repository.
- Missing IDs, webhook failure, open S1, incomplete sign-off, and low training
  completion story.

**Acceptance criteria**

- Raw weighted score, caps, final score, and displayed label reconcile.
- Every visible number is backed by seeded records.
- The project remains clearly fictional.

### WP-6.2 — Anonymous disposable sandbox

**Build**

- Clone either seed into isolated expiring demo session.
- Safe mutations across selected mappings, UAT results, risks, and readiness.
- Session banner, expiry, reset, delete, and rate limiting.
- Cleanup job with idempotent expiry.

**Acceptance criteria**

- Canonical seeds never change.
- Sessions cannot access one another.
- Expired session data and uploaded files are deleted and verified.

### WP-6.3 — Guided implementation tour

**Build**

- Optional five-minute route through one traceability story and one blocker.
- Progress, skip, resume, keyboard support, and reduced-motion behaviour.
- Contextual explanation of the product decision, not a tooltip avalanche.

**Acceptance criteria**

- Tour never traps focus or blocks normal navigation.
- The product remains understandable without taking the tour.

### WP-6.4 — Portfolio case-study surface

**Build**

- **About this build** with architecture, trade-offs, testing, privacy,
  limitations, roadmap, GitHub, and deployment commit.
- Screenshots or short recorded walkthrough generated from the real application.
- README demo script for interviews.

**Acceptance criteria**

- No feature claim exceeds shipped behaviour.
- Architecture links to ADRs and tests.
- Reviewer can find the GitHub repository and live demo immediately.

### M6 exit gate

- A recruiter can explore both a successful and an at-risk implementation with
  no account.
- A technical reviewer can safely change a sandbox and see traceable effects.

## 11. M7 — Public-beta hardening and release

### Objective

Ship a dependable, accessible, observable public deployment backed by a
professional GitHub repository.

### WP-7.1 — Security and privacy hardening

**Build**

- Threat model for public demo, sandbox, uploads, exports, authentication, and
  tenant isolation.
- Upload content validation, rate limits, CSRF/session protections, redaction,
  expiry alerts, and secure headers.
- Dependency, secret, static-analysis, and license checks.
- Abuse and incident runbooks.

**Acceptance criteria**

- Workspace-isolation suite passes.
- Upload abuse and formula-injection cases are covered.
- No secret or real personal data exists in history or fixtures.

### WP-7.2 — Accessibility, responsive, and performance pass

**Build**

- Automated and manual WCAG-oriented checks on primary flows.
- Screen-reader labels, semantic tables, focus restoration, error summaries,
  reduced motion, high zoom, touch targets, and narrow-layout improvements.
- Bundle, query, image, caching, and large-table profiling.

**Acceptance criteria**

- Primary flows work keyboard-only.
- No serious automated accessibility violation remains.
- Agreed performance budgets pass on seeded projects.

### WP-7.3 — Observability and operations

**Build**

- Structured logging, metrics, traces, health checks, error reporting, and
  correlation IDs.
- Migration, seed, backup, restore, sandbox cleanup, and rollback runbooks.
- Synthetic uptime journey for landing → project → readiness.

**Acceptance criteria**

- Operators can distinguish app, DB, storage, and worker failures.
- Restore and cleanup are exercised in a non-production environment.
- Logs remain useful without sensitive record content.

### WP-7.4 — Deployment and public release

**Build**

- Production infrastructure selected in ADR.
- Preview deployments for pull requests and protected production deployment.
- Domain, metadata, icons, social preview, robots and sitemap decisions.
- Release notes, tagged version, demo validation checklist, and case study.

**Acceptance criteria**

- Production maps to a green commit.
- Fresh visitor can explore both seeds without authentication.
- Critical smoke tests pass against production.
- README clean-start commands and deployment architecture are accurate.

### M7 exit gate

- Public portfolio beta satisfies the definition of complete in `spec.md`.
- Repository and deployment can be presented confidently in an interview.

## 12. M8 — Optional proper RAG implementation copilot

### Objective

Add evaluated, permission-aware retrieval only after the core product is
complete. This milestone is optional and must be explicitly approved.

### WP-8.1 — Corpus, permissions, and ingestion

**Build**

- Approved entity/document corpus and canonical text representation.
- Versioned chunks with workspace, project, entity, timestamp, and access
  metadata.
- Idempotent ingestion, deletion, and reindexing.
- Synthetic prompt-injection documents.

**Acceptance criteria**

- Cross-workspace retrieval returns zero results.
- Deleted/superseded evidence does not appear in active answers.
- Chunk lineage resolves to the original LaunchPath record.

### WP-8.2 — Hybrid retrieval, reranking, and citations

**Build**

- Keyword and vector retrieval behind provider-neutral interfaces.
- Permission filters applied before candidate context reaches the model.
- Reranking, context budget, deduplication, and conflict detection.
- Record-level citations and deep links.

**Acceptance criteria**

- Every factual answer sentence is supported or clearly labelled as an
  inference.
- Missing/conflicting evidence produces abstention or a qualified answer.
- Retrieval traces expose record IDs and scores without sensitive text logs.

### WP-8.3 — Evaluation and read-only UX

**Build**

- Synthetic gold questions for both seed projects.
- Recall@k, irrelevant-context rate, citation precision, groundedness,
  abstention, injection resistance, latency, and cost evaluation.
- Read-only copilot UI with sources and feedback.

**Acceptance criteria**

- Evaluation thresholds are documented and enforced in CI for deterministic
  retrieval fixtures.
- Copilot cannot mutate projects, approvals, UAT, or readiness.
- Cost and latency are visible and bounded.

### M8 exit gate

- The feature qualifies as RAG: retrieval, grounding, citations, permissions,
  and evaluation are all implemented—not just a prompt over database text.

## 13. M9 — Authenticated workspace foundation

### Objective

Let an implementation lead enter a private tenant, select an authorised
workspace, create a project from a versioned template, and maintain its
discovery and scope evidence without weakening the public demo.

### WP-9.1 — Authentication and trusted session foundation

**Build**

- Approve and version the authenticated v1 roadmap and specification boundary.
- Integrate Better Auth behind an application-owned adapter with exact dependency
  pinning and explicit environment validation.
- Custom sign-in, account creation, sign-out, protected workspace entry, and
  safe local return paths.
- Provider-neutral application session contracts, failure states, threat-model
  update, and provider ADR.

**Acceptance criteria**

- Public portfolio routes remain available without authentication.
- Missing, partial, malformed, or unavailable auth configuration fails closed
  on private routes without breaking the public build.
- Provider SDK types do not enter `domain/` or permission policy.
- Session cookies are secure, signed, HTTP-only provider cookies and secrets are
  never exposed to client code or repository records.

### WP-9.2 — Workspace memberships and enforced role permissions

**Build**

- Resolve provider subjects to application users and active workspace
  memberships.
- Deterministic role/action policy for owner, implementation lead, contributor,
  and viewer.
- Authenticated workspace selection and workspace shell with honest empty,
  forbidden, and unavailable states.
- Repository and route guards requiring explicit workspace scope.

**Acceptance criteria**

- An authenticated user with no membership sees no private workspace data.
- Cross-workspace and insufficient-role access fail closed in domain,
  repository, route, and integration tests.
- Hidden controls never substitute for server-side authorization.

### WP-9.3 — Versioned project templates

**Build**

- Workspace-owned template and immutable template-version persistence.
- Draft, publish, retire, and clone policies with deterministic version numbers.
- Template index and editor for metadata, workstreams, discovery questions, and
  initial scope structure.
- Audited mutations and an explicitly synthetic starter template.

**Acceptance criteria**

- Published versions are immutable and projects can cite the exact source
  version.
- Only permitted roles can change or publish templates.
- Retiring a template does not alter projects created from older versions.

### WP-9.4 — Audited project creation from template

**Build**

- Validated project-creation flow for fictional customer, objective, target
  date, source template version, and owners.
- One transaction creates the customer/project structure, template provenance,
  initial workstreams, questionnaire, and audit event.
- Workspace project index and private project shell.

**Acceptance criteria**

- Partial project creation cannot survive a failed transaction.
- User input cannot mark a project as a canonical public seed.
- Created records remain inside the selected workspace and expose template
  provenance.

### WP-9.5 — Editable discovery and scope workflows

**Build**

- Workspace-scoped response, requirement, scope-baseline, and scope-item
  editors over existing deterministic policies.
- Confirmation, clarification, publication, supersession, and change-control
  transitions with optimistic concurrency.
- Source traceability, validation errors, empty states, and audited mutations.

**Acceptance criteria**

- Every write re-checks session, membership, role, workspace, record version,
  and canonical-read-only status.
- Confirmed requirements cannot cite missing/inaccessible sources and published
  baselines remain historical records.
- Meaningful mutations and their redacted audit events commit together.

### M9 exit gate

- A real authenticated member can create and open a private fictional project
  from a published template, then maintain discovery and scope evidence.
- Public canonical routes and anonymous sandbox behavior remain unchanged.
- All five packet PRs are independently reviewable in dependency order.

**Implementation status:** Complete and released on `main`. The five M9 pull
requests were reviewed and merged in dependency order, and the M9 verification
suite covers the exit gate. Accounts stay switched off on the public site until
its authentication secret is set and the hosted sign-in path is tested.

## 14. M10 — Editable data and integration workflows

### Objective

Let an authorised private-workspace member move synthetic CSV data from a
bounded upload through deterministic mapping, validation, reconciliation, and a
simulated import, while maintaining integration-readiness evidence without
storing credentials or calling a production customer system.

All five M10 packets are implemented. The hosted release waits for a production
backup, migrations 0025 to 0033, and a private storage bucket.
Public arbitrary upload remains disabled throughout this milestone; M10 upload
behavior belongs only to authenticated, workspace-scoped fictional projects.

### WP-10.1 — Bounded encrypted expiring CSV upload storage and abuse controls

**Objective**

Accept explicitly authorised synthetic CSV files for private projects without
weakening tenant isolation, the public canonical boundary, or the repository's
data-safety rules.

**Build**

- Workspace- and project-scoped upload flow requiring a trusted session, active
  membership, permitted role, optimistic project version, and an explicit
  synthetic-data and processing-authority declaration.
- Provider-neutral hosted object-store adapter using opaque keys, encryption in
  transit and at rest, checksum and expiry metadata, automatic lifecycle expiry,
  and application cleanup evidence; provider SDK types stay in `adapters/`.
- Hosted-provider ADR update covering region, retention, encryption, lifecycle,
  access, cleanup, and partial-failure behavior before provider adoption.
- Bounded streaming validation for CSV extension, MIME type, file signature,
  UTF-8 encoding, byte size, row count, column count, cell length, and
  decompression behavior, with safe display filenames that never become paths.
- Per-identity and per-workspace rate limits, storage quotas, and idempotent
  delete and expiry cleanup that removes the object and raw content while
  retaining only a minimal redacted provenance tombstone and append-only audit.
  Neither retained record contains raw rows, filenames, object keys, signed
  URLs, session tokens, or object-store credentials.

**Acceptance criteria**

- Cross-workspace, insufficient-role, canonical-project, expired-session, and
  stale-version upload attempts fail closed before object access is granted.
- Invalid or abusive files are rejected within the configured bounds, and no
  rejected content or original filename controls a storage path.
- Expiry or user deletion revokes access and removes the object and raw parsing
  artifacts idempotently, while preserving the upload identifier, checksum,
  workspace/project scope, lifecycle timestamps and outcome needed for immutable
  run lineage, plus its append-only redacted audit event. Partial-failure retry
  is covered by tests.
- Hosted storage proves encryption, opaque keys, bounded access, and automatic
  expiry without exposing provider types or credentials outside the adapter,
  and the accepted ADR records the provider decision and operating controls.
- Public canonical projects and anonymous sandboxes still accept no arbitrary
  upload.

### WP-10.2 — Editable versioned target schemas, mappings, and deterministic transforms

**Objective**

Let permitted members define how one immutable upload version maps into a
versioned target schema with deterministic, reviewable transformations.

**Build**

- Workspace-owned target objects, fields, and immutable published schema
  versions for Organisation, Contact, Deal, Location, and User.
- Draft, publish, supersede, and clone lifecycle for mapping sets tied to an
  exact upload checksum and target-schema version.
- Editors for direct copy, rename, fixed value, date normalisation, enum
  mapping, concatenate, split, trim, case normalisation, and synthetic-reference
  lookup rules.
- Bounded sample previews with per-field source and rule explanations,
  optimistic concurrency, workspace-scoped authorization, and atomic redacted
  audit events.

**Acceptance criteria**

- The same upload checksum, schema version, mapping version, and transform
  policy produce the same preview.
- Invalid rule composition, missing fields, inaccessible references, and stale
  edits fail before a mapping can be published.
- Published schema and mapping versions are immutable; corrections create a new
  version without changing prior run provenance.
- Every transformed field identifies its source and applied rule versions, and
  canonical public evidence remains read-only.

### WP-10.3 — Immutable validation and reconciliation runs with simulated approval

**Objective**

Produce reproducible validation and reconciliation evidence, then require an
explicit approval or rejection that can mark the exact preview eligible for the
later simulated-import lifecycle in WP-10.5.

**Build**

- Immutable validation runs pinned to upload checksum, target-schema version,
  mapping version, validator version, configured limits, actor, and timestamps.
- Required, type, format, enum, uniqueness, reference, relationship, and
  business-rule validators with bounded execution, safe issue aggregates, and
  redacted row-level previews.
- A mutually exclusive reconciliation partition of accepted, rejected, and
  intentionally skipped rows whose sum must equal the input-row count.
  Duplicate, warning, and exception counts are non-additive annotations or
  subsets and never extra terms in the balancing equation.
- Explicit approve or reject events for a simulated migration preview; approval
  marks only that exact preview eligible for WP-10.5, while reruns and
  corrections create new evidence instead of overwriting prior results.

**Acceptance criteria**

- Run totals and issues are reproducible from the pinned versions, and a rerun
  never mutates the evidence of an earlier run.
- An unbalanced accepted/rejected/intentionally-skipped partition, unresolved
  blocking issue, inaccessible source, or stale approval target cannot be
  approved; overlapping annotations cannot inflate the partition totals.
- Approval records the permitted actor, exact evidence versions, statement, and
  audit event atomically.
- WP-10.3 records no simulated-import execution or outcome; those belong only to
  WP-10.5. Approval cannot send records to, or mutate, an external production
  system.

### WP-10.4 — Workspace-scoped integration readiness editor with deterministic mock evidence

**Objective**

Let permitted members maintain integration plans and deterministic test
evidence while keeping credential values and live customer calls outside
LaunchPath.

**Build**

- Workspace-scoped integration inventory and editor for the checklist fields in
  specification section 9.4, with role checks, optimistic concurrency, and
  atomic redacted audit events.
- Authentication method names and required scopes as descriptive metadata only;
  reject credential values, secret-bearing URLs, tokens, passwords, private
  keys, and webhook secrets at every runtime boundary.
- Versioned deterministic mock fixtures and immutable runs for connectivity,
  authentication contract, schema, happy path, malformed payload, timeout,
  retry, duplicate delivery, rate limit, and signature failure checks. Each run
  pins the integration-plan, fixture, check-policy, and runner versions plus
  actor and execution timestamps.
- Deterministic readiness calculation that names missing or failing required
  evidence and links each state to the exact mock run. Evidence is current only
  when a passing immutable run is pinned to the current integration-plan version
  and the required fixture, check-policy, and runner versions.

**Acceptance criteria**

- Cross-workspace and insufficient-role reads or writes fail closed, including
  evidence links and referenced project records.
- A credential-like value is rejected and never enters storage, logs, audit
  summaries, mock fixtures, or rendered error details.
- An integration cannot become Ready while a required check lacks passing,
  current evidence under the pinned-version rule; any integration-plan or
  required fixture/check-policy/runner version change makes older evidence
  historical, and reruns preserve previous results.
- Tests use only deterministic mock servers or fixtures, and no application path
  calls a live customer endpoint.

### WP-10.5 — Safe import and export lifecycle controls

**Objective**

Close the M10 data-workflow lifecycle with a non-production simulated import and
bounded, expiring interim data and integration exports that preserve provenance
and prevent data leakage. The full implementation handover brief in
specification section 9.9 remains planned for M11.

**Build**

- Deterministic simulated-import lifecycle that consumes only an approved,
  balanced migration preview and records the exact upload, schema, mapping,
  validator, reconciliation, approval, and result versions. WP-10.5 exclusively
  records simulated-import execution and outcome.
- Workspace-scoped interim export requests for allowlisted data and integration
  evidence, with generated time, project/version identifiers, limitations, and
  a prominent fictional-data notice. These exports do not include or claim the
  full scope, decision, UAT, defect, readiness, risk, training, adoption, and
  sign-off handover brief reserved for M11.
- Formula-prefix neutralisation, safe filenames, fixed record and byte limits,
  rate limits, opaque expiring download references, no-store responses, and
  explicit revoke, delete, and expiry states.
- Atomic lifecycle and audit metadata plus idempotent cleanup that removes
  generated artifacts without placing raw export content in logs or audit
  events.

**Acceptance criteria**

- A simulated import cannot start from missing, rejected, unbalanced,
  superseded, stale, or cross-workspace evidence and cannot call an external
  production system.
- Interim exports expose no credential, hidden database identifier, unapproved
  field, or unescaped spreadsheet-formula prefix and cannot be represented as a
  complete implementation handover brief.
- Only a current permitted workspace member can create or download an export;
  revocation, deletion, and expiry fail closed and are idempotent.
- Every import and export state resolves to immutable source versions and a
  redacted audit trail, while public canonical behavior remains unchanged.

### M10 exit gate

- An authorised private-workspace member can upload a bounded synthetic CSV,
  publish a versioned schema and mapping, run immutable validation and
  reconciliation, approve its preview in WP-10.3, execute the eligible simulated
  import in WP-10.5, maintain deterministic mock integration evidence, and
  generate a safe expiring interim data/integration export.
- Every read and mutation is workspace-scoped; meaningful mutations and
  redacted audit events commit together; immutable run evidence is never
  overwritten.
- Public canonical seeds remain read-only, anonymous sandbox behavior remains
  unchanged, and no M10 path stores credentials, accepts real customer data, or
  calls a live customer system.
- The full repository verification suite, upload-abuse suite, tenant-isolation
  suite, lifecycle-cleanup tests, deterministic mock contracts, and primary
  browser workflows pass.
- M10 is complete only after WP-10.1 through WP-10.5 are each reviewed and
  merged in dependency order.

## 15. M11 — Editable assurance and go-live workflows

### Objective

Let a private-workspace team take a project from confirmed requirements to a
recorded go-live decision: decisions, UAT, defects, plan, training, sign-off,
readiness, and a handover that never changes after it is issued.

### Rules shared by every M11 packet

- Three permissions: `assurance:view` (all roles), `assurance:edit` (owner,
  implementation lead, contributor) and `assurance:approve` (owner,
  implementation lead).
- Every mutation re-checks session, membership, role, and workspace. Inside the
  transaction it locks the membership first and the project second, compares the
  record version where the record is editable, and writes one redacted audit
  event. A member suspended a moment earlier cannot finish a write.
- Canonical public projects cannot be reached by any M11 write.
- The rules in `domain/` decide. No page, action, or model decides an outcome.

### WP-11.1 — Decision register and UAT authoring and runs

**Build**

- Configuration decisions with options, a selected option, rationale, owner, due
  date, and requirement links; approval or rejection with a statement; an
  approved decision is replaced, never edited.
- UAT cases with objective, preconditions, test data, steps, expected result,
  priority, owner, evidence requirement, and requirement links or an approved
  exception.
- Results as append-only events: passed, failed, blocked, or skipped with a
  reason. Each new result names the one before it.

**Acceptance criteria**

- Every approval and rejection is its own append-only approval event naming the
  member who made it. A request for information is recorded in the audit history.
- A case with a recorded result cannot be edited; it is retired and replaced.
- A failed case becomes passed only through a new result. Each result has at most
  one successor, so the history cannot fork, and a case with none is "not run".
- Requirements without an active case are listed by name.

### WP-11.2 — Defects and retests

**Build**

- Defects with severity, environment, expected and actual behaviour,
  reproducibility, owner, target fix, and an optional link to the failed result.
- Fix, retest, close, reopen, and known-issue exception.

**Acceptance criteria**

- Closing needs resolution text and a retest that passed after the latest fix, or
  an exception approved by an owner or implementation lead.
- Reopening a defect starts a new fix cycle. Retests and exceptions from an
  earlier cycle no longer count.
- An S1 defect cannot be waived as a known issue.

### WP-11.3 — Milestones, tasks, and risks

**Build**

- Editable milestones and tasks with dependencies, and risks with trigger,
  mitigation, contingency, owner, and review date.

**Acceptance criteria**

- A circular or cross-project dependency is refused.
- Milestone status is derived from evidence, not typed in.
- Risk exposure is shown, and unresolved blockers stay on the project page until
  they are resolved.

### WP-11.4 — Training and adoption

**Build**

- Training assets linked to requirements, cohorts, sessions with attendance, and
  adoption metrics with measurements.

**Acceptance criteria**

- Completed cannot exceed attended, and attended cannot exceed invited.
- Training completion and product adoption stay separate figures. The readiness
  check for training passes at 80% completion, compared without rounding.
- Metrics are defined before go-live. Once the project is live, definitions are
  locked and only measurements can be added.

### WP-11.5 — Sign-off, readiness, and the go-live decision

**Build**

- Versioned sign-off policy that names each required signer, the workspace member
  who holds that role, and what they sign for.
- Readiness worked out from the project's own records, stored as an immutable
  calculation, with a visible notice once the records have moved on.
- Attestations for the three checks that have no record behind them, and
  not-applicable exclusions with a reason. Both are audited and can be withdrawn.
- A go-live decision tied to one current calculation, and phase changes that
  follow the transition rules.

**Acceptance criteria**

- Only the named member can sign, and each signature stores who that was. An
  empty policy never counts as signed. Private projects treat every newer
  published scope baseline as material, so it makes earlier signatures out of
  date, as does naming a different signer.
- Gates are worked out from records, never passed in. The calculation, the
  approval, and the move to live each work out the evidence again inside their
  own transaction and refuse if it differs from the stored calculation.
- A check that has records behind it cannot be excluded, and no exclusion can
  switch off a hard gate that has evidence against it.
- Approval is refused when readiness is out of date, not ready, or at risk.
  "Ready with conditions" needs written conditions. A deferred or older decision
  cannot move the project to live.
- A date passing never moves the phase.

**Known limit**

- Readiness policy v1 scores a part at zero when every one of its checks is ruled
  out, and the page says so. Changing that needs a new policy version, because
  stored calculations have to stay reproducible.

### WP-11.6 — Versioned handover

**Build**

- Numbered handover versions holding scope, decisions, mapping summary,
  integration state, UAT, defects, readiness, risks, training, adoption, and
  sign-off, with a printable page and a CSV download.

**Acceptance criteria**

- An issued version never changes, and its SHA-256 digest proves it.
- Issuing, reading, and downloading a version each check the current membership.
  Responses are not cached, and the number and size of versions are limited.
- Output carries the generated time, project, version, fictional-data notice, and
  limitations, exposes no internal identifier, and neutralises formula prefixes.

### M11 exit gate

- One integration test takes a private project from requirements to a live phase
  and an issued handover.
- Cross-workspace and insufficient-role writes fail in domain, repository, and
  action tests.

## 16. M12 — Product operations and v1 release

### WP-12.1 — Invitations and membership lifecycle

**Build**

- Single-use invitation links that expire after seven days. The link is shown
  once, only its hash is stored, and LaunchPath sends no email.
- Role change, suspend, reactivate, and remove, with an append-only access log.

**Acceptance criteria**

- A used, expired, revoked, or altered link gives nothing away and grants nothing.
  Two people opening one link at once cannot both join.
- A link cannot change the role of a current member or bring back a suspended one.
- A workspace always keeps one active owner, including under concurrent changes.

### WP-12.2 — In-product notifications

**Build**

- Notices written in the same transaction as the event: assigned as signer,
  signature out of date, go-live decided, handover issued, and access changed.

**Acceptance criteria**

- A member sees only their own notices, only while their membership is active.

### WP-12.3 — Durable, privacy-safe telemetry and error reports

**Build**

- Server errors and slow operations stored with route pattern or operation name,
  error class, digest, and duration, and removed after 30 days.

**Acceptance criteria**

- No message text, stack, query, user, address, or record content is stored.
- A telemetry failure never breaks a request.

### WP-12.4 — Account and workspace administration

**Build**

- Account page: name, password, other sessions, and account deletion.
- Workspace settings: rename, members, access log, health figures, and closure.

**Acceptance criteria**

- Deleting an account removes its sign-in data and keeps project history under a
  neutral name. A sole owner has to hand over or delete the workspace first.
- Closing a workspace needs its name typed in full. It ends everyone's access at
  once, revokes open invitations, and marks uploaded files for removal. The audit
  history is append-only, so the records are kept, and the page says so.

### WP-12.5 — v1 release gates

**Build**

- Threat model, accessibility, performance, backup and restore, incident,
  deployment, and release documents brought up to date with M11 and M12.

**Acceptance criteria**

- The full verification suite passes, and backup and restore are rehearsed.
- The hosted release is labelled only with what is switched on there.

## 17. Verification command baseline

The exact commands are established in WP-0.1 and kept stable. The intended
root suite is:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm test:integration
pnpm test:e2e
pnpm build
```

Packets that do not require a database or browser may run the relevant subset
during iteration, but each milestone exit runs the complete suite.

## 18. Suggested issue labels

- `work-packet`
- `domain`
- `database`
- `frontend`
- `accessibility`
- `security`
- `migration`
- `uat`
- `readiness`
- `demo-data`
- `observability`
- `documentation`
- `adr-needed`
- `rag-optional`

## 19. Recommended build order discipline

The most important portfolio proof appears in M2–M5. Do not spend the early
weeks on an AI assistant, animation showcase, complex permissions UI, real CRM
connectors, or a visual process-map canvas. A polished deterministic migration
and UAT-to-readiness story is more credible for implementation and solutions
roles than a broad collection of unfinished features.
