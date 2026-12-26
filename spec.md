# LaunchPath product and technical specification

**Version:** 0.3
**Status:** Accepted for authenticated product expansion
**Owner:** Sunny Talwar  
**Primary build tool:** Codex  
**Current tagged public release:** v0.7.0-beta.1 public portfolio beta
**Target release:** v1.0.0 authenticated product
**Implementation status:** M9 (WP-9.1–9.5) is released on `main`; PRs #38
through #42 were reviewed and merged in dependency order. The code for M10
(WP-10.1–10.5), M11 (WP-11.1–11.6), and M12 (WP-12.1–12.5) is in the repository
but not released on the hosted site.

## 1. Product summary

LaunchPath is a SaaS implementation control tower for planning, executing, and
demonstrating customer onboarding projects. It turns discovery answers into an
agreed scope, configuration decisions, validated data mappings, integration
checks, UAT evidence, training plans, adoption measures, risks, and an
explainable go-live decision.

The public product is seeded with two complete fictional customer projects so a
recruiter or hiring manager can explore a realistic implementation without
creating an account, uploading data, or understanding the product beforehand.
Visitors can inspect the projects in read-only mode or clone one into a
temporary sandbox and safely change mappings, UAT outcomes, risks, and
readiness inputs.

LaunchPath is not a generic task manager. Its portfolio promise is:

> Translate customer requirements into a configured, tested, auditable SaaS
> implementation—and make go-live readiness defensible.

## 2. Product principles

1. **Implementation evidence over status theatre.** A phase is complete only
   when its required evidence, owner, and acceptance conditions exist.
2. **Customer decisions are traceable.** Scope, configuration, exceptions, and
   approvals retain who decided what, when, and why.
3. **Migration is preview-first.** Files are mapped, transformed, validated,
   reconciled, and approved before any import can be represented as complete.
4. **Readiness is explainable.** Every score links to the checks and blockers
   that produced it; critical gates cannot be hidden by a high average.
5. **UAT proves outcomes.** Test cases trace back to requirements and record
   evidence, defects, retests, and sign-off.
6. **The demo is honest.** Seed data, people, companies, APIs, messages, and
   outcomes are explicitly fictional and synthetic.
7. **Safe by default.** The public demo cannot call real customer systems,
   expose credentials, send messages, or execute a production migration.
8. **AI assists; rules decide.** AI may summarise or retrieve evidence, but
   deterministic rules own validation, state transitions, and readiness gates.
9. **A visitor should understand it quickly.** The product tells a coherent
   implementation story in five minutes while retaining enough depth for a
   technical review.
10. **Accessible and responsive.** Core workflows work with keyboard, screen
    readers, narrow screens, reduced motion, and high zoom.

## 3. Problem and positioning

### 3.1 Problem

SaaS implementations commonly spread across questionnaires, spreadsheets,
email threads, ticketing tools, documents, and meetings. This creates recurring
failure modes:

- requirements do not remain connected to scope and test coverage;
- configuration decisions lose their rationale and approval history;
- data mappings are agreed verbally and validation happens too late;
- API and webhook dependencies have unclear owners;
- UAT is reduced to a checklist without evidence or retesting;
- go-live status is presented as a percentage that hides hard blockers;
- training attendance is confused with product adoption;
- risks and customer actions become stale or ownerless;
- handover lacks a durable record of why the system was configured that way.

### 3.2 Positioning

LaunchPath is an **implementation operating workspace**, not a CRM, customer
success platform, ETL engine, ticketing system, or general project manager.

It sits between commercial handoff and post-go-live adoption. The first release
models the implementation work and safely previews technical actions; it does
not connect to or modify a real production SaaS account.

### 3.3 Primary users

- Implementation consultant or implementation manager.
- Solutions engineer or technical account manager.
- Customer success manager coordinating onboarding.
- Customer project lead, system administrator, or data owner.
- Executive sponsor reviewing risk and go-live readiness.
- Recruiter or hiring manager evaluating Sunny's portfolio.

## 4. Goals and non-goals

### 4.1 Public portfolio-beta goals

- A visitor can enter a seeded project from the landing page with no account.
- The overview explains current phase, timeline, owners, critical blockers, and
  go-live readiness in under one screen.
- Requirements connect to scope items, configuration decisions, UAT cases, and
  training content.
- A visitor can inspect a deterministic synthetic CSV mapping, transformation
  preview, row-level validation evidence, and reconciled accepted and rejected
  totals. A disposable sandbox can change the controlled mapping gate without
  accepting arbitrary public uploads.
- Integrations expose ownership, environment, authentication type, webhook or
  API checks, retry expectations, and test evidence without storing secrets.
- UAT presents requirement-linked test runs, evidence, defects, retests, and
  formal sign-off; the sandbox can safely change a controlled UAT outcome.
- Readiness scoring is deterministic, versioned, explainable, and constrained
  by critical gates.
- Risks, blockers, tasks, milestones, training, and adoption metrics remain
  connected to the implementation timeline.
- Every supported sandbox change creates a session trace event.
- Two fictional projects demonstrate different complexity levels and outcomes.
- The repository, CI, seed data, tests, decisions, and deployment are suitable
  for technical review when repository access is granted. The production demo
  remains public and identifies its source commit while repository visibility
  remains an explicit owner decision.

### 4.2 Non-goals for public beta

- A complete competitor to Jira, Asana, Salesforce, HubSpot, or an ETL tool.
- Connecting to a real CRM, billing platform, identity provider, or customer
  production environment.
- Storing API keys, OAuth refresh tokens, passwords, or webhook secrets.
- Executing a real data migration or sending a live webhook.
- Customer billing, contracts, resource planning, or professional-services
  revenue recognition.
- A fully configurable no-code workflow builder.
- Real-time collaborative document editing.
- Automatic approval or go-live decisions generated by an LLM.
- A chat interface as the primary navigation model.
- Uploading confidential, regulated, or proprietary customer data to the public
  demo.

### 4.3 Authenticated v1 goals

- A person can create an account, enter only workspaces where they hold an
  active membership, and sign out without affecting public portfolio access.
- Workspace roles are enforced by application policy and repository scope, not
  by hidden navigation or identity-provider metadata.
- An implementation lead can publish a versioned project template, create a
  private fictional project from that exact version, and retain its provenance.
- Discovery responses, requirements, and scope records can be edited with
  validation, optimistic concurrency, and an audit event in the same
  transaction.
- Later v1 milestones complete the data, UAT, sign-off, readiness, export,
  notification, and production-operations surfaces listed in the approved
  roadmap.
- Public canonical projects remain immutable and all repository fixtures remain
  synthetic even after private workspaces ship.

### 4.4 Authenticated v1 non-goals

- Real customer production data, credentials, or proprietary documents in the
  repository, demonstrations, or automated tests.
- Live CRM or production-system mutation before a separately approved provider
  packet and threat-model review.
- Billing, revenue recognition, staffing, or general-purpose project
  management.
- AI-owned approvals, readiness transitions, or go-live decisions.
- Real-time collaborative document editing in v1.

## 5. Release scope

### 5.1 Demonstration baseline

- One seeded customer project.
- Overview, discovery summary, scope, decision log, risks, and milestones.
- One synthetic data mapping with validation results.
- One UAT suite with a defect and retest.
- Deterministic readiness score with a visible blocking gate.
- Read-only public mode.

### 5.2 Public portfolio beta — shipped scope

- Two seeded projects and an anonymous disposable sandbox clone.
- Read-only discovery, process, scope, decision, data, integration, UAT,
  readiness, training, adoption, risk, task, and audit evidence for both seeds.
- Controlled sandbox changes to mapping, UAT, and risk outcomes with
  deterministic readiness recalculation, trace history, reset, deletion, rate
  limiting, and automatic expiry.
- Versioned domain policies, workspace-scoped persistence boundaries, and an
  exportable fictional implementation summary.
- Responsive UI, accessibility and performance gates, automated tests,
  operations documentation, and a commit-identifying production deployment.
- No account, public upload, model call, credential, or live customer-system
  dependency.

### 5.3 Authenticated product expansion — approved and in progress

- Authenticated private workspaces for user-created synthetic implementation
  projects.
- User-facing versioned project templates and enforced role-based permissions.
- Full editable discovery, mapping, validation, UAT, defect, sign-off, risk,
  and readiness workflows.
- Strictly bounded CSV upload backed by encrypted expiring object storage.
- Richer import/export, analytics, in-product notifications, and durable hosted
  telemetry.
- The optional read-only implementation copilot described by M8, including
  retrieval, citations, evaluation, and a provider decision. WP-8.1 is only its
  corpus and ingestion foundation.

The first approved v1 tranche is WP-9.1 through WP-9.5: authentication,
workspace membership, project templates, audited project creation, and editable
discovery/scope. PRs #38 through #42 were reviewed and merged to `main` in
dependency order, so M9 is released. The five M10 packets map the next tranche
to sections 9.3, 9.4, 12, 15, and 16 plus only the bounded interim data and
integration export controls from section 9.9. The full section 9.9
implementation handover brief is part of M11. The code for M10 and M11 is in the
repository, and their hosted release is still pending. Later capabilities remain
planned until their own roadmap packets are reviewed and merged.

## 6. Seeded demo companies

All names, domains, people, records, APIs, messages, metrics, and documents in
the seeds are fictional.

### 6.1 Juniper Metrics — guided mid-market rollout

**Customer:** Juniper Metrics, a 90-person B2B analytics company.  
**Product being implemented:** RelayCRM, a fictional SaaS CRM.  
**Objective:** Replace spreadsheets with a shared lead-to-renewal process before
the next quarter.  
**Complexity:** Medium.  
**Target go-live:** Six weeks from kickoff.

Seed story:

- 3,200 organisations and 11,800 contacts from three CSV sources;
- sales, customer success, and finance stakeholders;
- two pipeline definitions and one lifecycle automation;
- billing-status API and product-usage webhook checklists;
- a duplicate-domain rule that initially blocks migration sign-off;
- 18 UAT cases, one failed role-permission test, and a successful retest;
- training for sales and customer-success cohorts;
- readiness improves from 64 to 91 after evidence and sign-off are completed.

This project demonstrates a controlled, successful implementation with visible
issue resolution.

### 6.2 Northstar Freight — complex rollout at risk

**Customer:** Northstar Freight, a 260-person logistics software provider.  
**Product being implemented:** RelayCRM Enterprise.  
**Objective:** Unify regional account data and standardise onboarding handoffs.
**Complexity:** High.  
**Target go-live:** Ten weeks from kickoff.

Seed story:

- 47,000 account, contact, and location records from five regional exports;
- conflicting account ownership rules and missing external identifiers;
- SSO, data-warehouse export, and event-webhook dependencies;
- one pending security decision and an unstable webhook test;
- 32 UAT cases, three open defects, and incomplete executive sign-off;
- low training completion in one region;
- an apparent weighted score above 80 that is capped below ready because a
  critical data-reconciliation gate and a severity-one defect remain open.

This project demonstrates honest risk management and why a readiness score must
not hide blockers.

## 7. Core user journeys

### 7.1 Public portfolio visitor

1. Land on a concise product page and select **Explore a complete rollout**.
2. Choose Juniper Metrics or Northstar Freight.
3. See an implementation overview with a short guided-tour path.
4. Follow requirement → scope → configuration → mapping → UAT → readiness
   traceability for one scenario.
5. Inspect an audit trail and a before/after readiness explanation.
6. Optionally clone the project into a temporary sandbox and change an outcome.
7. Open the architecture, test, and GitHub links from an **About this build**
   page.

### 7.2 Implementation lead — planned post-beta journey

1. Create a project from a template and set customer, target date, workstream
   owners, and implementation policy.
2. Send or facilitate discovery outside the product, then capture responses and
   supporting evidence in LaunchPath.
3. Convert confirmed needs into in-scope, out-of-scope, assumption, dependency,
   or change-request items.
4. Record configuration decisions and request the required fictional approvals.
5. Map, validate, and reconcile a sample migration file.
6. Complete integration checks without entering real credentials.
7. Generate UAT cases from approved requirements, run them, link defects, and
   collect sign-off.
8. Track training and early-adoption measures.
9. Review gates and score, record a go/no-go recommendation, and export a
   handover summary.

### 7.3 Customer project owner — planned post-beta journey

1. Review assigned discovery questions, decisions, risks, and UAT tests.
2. Add context or evidence.
3. Approve or reject only decisions permitted by the role.
4. See exactly what is blocking the target date.
5. Complete sign-off with an explicit statement and timestamp.

## 8. Information architecture

Each project uses the following stable navigation:

1. **Overview** — health, phase, timeline, score, blockers, owner actions.
2. **Discovery** — questionnaire, requirements, stakeholders, process maps.
3. **Scope & decisions** — scope baseline, assumptions, change requests,
   configuration decisions, approval history.
4. **Data migration** — sources, mappings, transformations, validation preview,
   reconciliation, approval.
5. **Integrations** — API/webhook/SSO checklist and test evidence.
6. **UAT** — suites, cases, runs, evidence, defects, retests, sign-off.
7. **Go-live** — readiness dimensions, hard gates, recommendation, checklist.
8. **Training & adoption** — assets, sessions, attendance, activation and usage
   measures.
9. **Plan** — milestones, tasks, dependencies, risks, blockers, owners.
10. **Activity** — immutable human-readable audit history.

Global navigation contains demo projects, the disposable sandbox, a data-safety
notice, the guided tour, and **About this build**. The released M9 tranche adds
authenticated workspace and user-facing project-template navigation without
changing the anonymous portfolio route.

## 9. Functional requirements

Sections 9–17 are the durable product and domain contract. For the public
portfolio beta, canonical project surfaces are read-only and only the controlled
sandbox mutations in section 5.2 are enabled. M9 authenticated discovery and
scope mutations are released on `main`. M10 and M11 editing surfaces and the M12
invitation, notice, account, and administration surfaces are in the code but not
released on the hosted site. Public uploads, provider integrations, email,
export to a hosted telemetry service, and the copilot remain planned behavior.
Neither group may be presented as shipped.

### 9.1 Discovery and requirements

- Versioned questionnaire templates grouped by business process, data,
  integration, security, reporting, training, and success criteria.
- Question types: text, single choice, multiple choice, number, date, and
  evidence attachment reference.
- Response statuses: Draft, Submitted, Clarification needed, Confirmed,
  Superseded.
- A confirmed response can create one or more requirements.
- Requirement fields: statement, rationale, source, owner, priority, acceptance
  criteria, status, tags, and links to scope, decisions, UAT, risks, and training.
- The system highlights confirmed requirements without UAT coverage.
- Process maps use structured stages, actors, inputs, outputs, systems, and pain
  points. A drag-and-drop canvas is not required for MVP.

### 9.2 Scope, change control, and decisions

- Scope item types: In scope, Out of scope, Assumption, Dependency, Constraint.
- A published scope baseline is immutable; subsequent changes create versions.
- Change requests record reason, impact on date/effort/risk, decision, and
  approval.
- Configuration decisions include options considered, selected option,
  rationale, affected requirements, owner, due date, and approval state.
- Approval history is append-only. A correction creates a new event rather than
  overwriting the original decision.
- Statuses: Proposed, Needs information, Approved, Rejected, Superseded.

### 9.3 CSV mapping and migration preview

- Accept UTF-8 CSV only for MVP.
- Default sandbox limits: 5 MB, 20,000 rows, 100 columns, 10,000 characters per
  cell; limits are configuration, not magic constants in UI code.
- Uploaded files receive a checksum, expiry time, and explicit synthetic-data
  declaration.
- Canonical target objects for the seed: Organisation, Contact, Deal, Location,
  and User.
- Mapping rules support direct copy, rename, fixed value, date normalisation,
  enum mapping, concatenate, split, trim, case normalisation, and lookup against
  a synthetic reference table.
- Every transformation is deterministic, versioned, previewable, and tested.
- Validation categories: required, type, format, enum, uniqueness, reference,
  relationship, and business rule.
- Preview shows source row, transformed record, warnings, errors, and applied
  rule versions.
- Reconciliation must satisfy:

```text
input rows = accepted rows + rejected rows + intentionally skipped rows
```

- A migration preview can be Approved for simulated import or Rejected. Public
  beta never imports into a live third-party system.
- Exports escape spreadsheet-formula prefixes and never include secrets.

### 9.4 Integration readiness

- Integration types: REST API, outbound webhook, inbound webhook, SSO, scheduled
  file exchange, and analytics export.
- Checklist captures business purpose, owner, dependency, environment,
  authentication method name, scopes required, endpoint, payload schema,
  retries, timeout, idempotency expectation, rate limit, monitoring owner, and
  rollback plan.
- Never store credential values. Demo tokens are visibly fake and non-secret.
- Test results use deterministic mock servers or fixtures.
- Test types: connectivity, authentication contract, schema, happy path,
  malformed payload, timeout, retry, duplicate delivery, rate limit, and
  signature failure.
- An integration cannot be Ready while a required check lacks passing evidence.

### 9.5 UAT and defects

- UAT cases link to at least one requirement or explicitly explain the exception.
- Case fields: objective, preconditions, test data, steps, expected result,
  priority, owner, requirement links, and evidence requirement.
- Run outcomes: Not run, Pass, Fail, Blocked, Skipped with reason.
- Failed cases may create or link a defect.
- Defect fields: severity, reproducibility, expected/actual, environment, owner,
  target fix, evidence, resolution, and retest link.
- Defect severities: S1 Critical, S2 High, S3 Medium, S4 Low.
- A closed defect requires a passing retest or a documented, approved exception.
- Sign-off captures scope, signer role, statement, timestamp, unresolved known
  issues, and readiness-policy version.

### 9.6 Go-live readiness

The default score is deterministic and versioned:

| Dimension | Weight |
|---|---:|
| Discovery and scope | 15% |
| Configuration and decisions | 15% |
| Data migration | 20% |
| Integrations | 15% |
| UAT and defects | 20% |
| Training and adoption | 10% |
| Delivery governance | 5% |

Each dimension contains explicit checks worth fixed points. The UI shows earned,
available, not-applicable, and blocked points. Not-applicable checks are removed
from that dimension's denominator only with a reason and audit event.

Hard gates override the weighted result:

- failed reconciliation or unapproved migration preview caps status at **Not
  ready** and score display at 59;
- any open S1 defect caps status at **Not ready** and score display at 59;
- missing required customer or internal sign-off caps status at **At risk** and
  score display at 79;
- a critical integration without passing contract tests caps status at **At
  risk** and score display at 69;
- a critical risk without an owner and mitigation caps status at **At risk**.

Readiness labels:

- 90–100 and no blocking gate: Ready;
- 75–89 and no blocking gate: Ready with conditions;
- below 75 or any non-critical gate: At risk;
- any critical gate: Not ready.

Every recalculation stores policy version, inputs, raw weighted score, caps,
final score, label, and explanation.

### 9.7 Training and adoption

- Training assets have audience, format, owner, version, and linked requirements.
- Sessions record cohort, date, facilitator, invite count, attendance, completion,
  and feedback.
- Adoption metrics are defined before go-live with name, owner, source, baseline,
  target, cadence, and measurement caveat.
- Seed metrics include user activation, required-field completeness, pipeline
  hygiene, workflow usage, and support volume.
- LaunchPath distinguishes training completion from product adoption.

### 9.8 Plan, risks, and activity

- Milestones contain target, forecast, actual date, owner, dependencies, and
  evidence-based status.
- Tasks contain workstream, owner, due date, status, blocker, and linked records.
- Risks use probability, impact, exposure, trigger, mitigation, contingency,
  owner, due date, and review date.
- Blockers are risks/issues preventing a required next action and appear on the
  overview until resolved.
- Audit events include actor, timestamp, action, entity, before/after summary,
  source, correlation ID, and reason when required.
- Audit history is append-only through the application.

### 9.9 Export and handover

- Export a printable implementation brief containing scope, decisions, mapping
  summary, integration state, UAT results, known defects, readiness explanation,
  risks, training, adoption plan, and sign-off.
- Exported reports show generated time, project/version identifiers, fictional
  data notice for demo projects, and limitations.
- CSV exports prevent formula injection.
- The public demo does not expose internal database identifiers or hidden fields.

## 10. State models and invariants

### 10.1 Project phase

```text
Draft → Discovery → Design → Configure → Validate → Ready for go-live
      → Live → Adoption → Complete
```

Projects may move backward with a reason. **Ready for go-live** requires a
readiness calculation and the configured approvals. **Live** requires an
explicit go-live record; a date passing does not change phase automatically.

### 10.2 Critical invariants

- No record is considered approved without an approval event.
- No UAT failure becomes passed without a new test-run result.
- No defect becomes closed without resolution text and retest/exception link.
- No migration preview is successful unless reconciliation balances.
- No integration is ready while required tests lack passing evidence.
- No readiness score hides an active cap or gate.
- No demo action calls a real external system.
- No audit event stores credentials or unredacted uploaded rows.
- Cross-workspace reads and writes are forbidden at the query boundary.

## 11. Data model

Every mutable table includes `id`, `workspace_id`, `created_at`, `updated_at`,
and optimistic-concurrency version where appropriate.

### 11.1 Identity and portfolio demo

- `users`
- `workspaces`
- `workspace_memberships`
- `demo_sessions`
- `project_templates`
- `template_versions`

### 11.2 Customer and project

- `customers`
- `contacts`
- `implementation_projects`
- `project_workstreams`
- `stakeholders`
- `milestones`
- `tasks`
- `task_dependencies`

### 11.3 Discovery, scope, and decisions

- `questionnaire_templates`
- `questionnaire_questions`
- `questionnaire_runs`
- `questionnaire_responses`
- `requirements`
- `process_maps`
- `process_steps`
- `scope_baselines`
- `scope_items`
- `change_requests`
- `configuration_decisions`
- `approval_events`

### 11.4 Data migration

- `data_sources`
- `data_uploads`
- `target_objects`
- `target_fields`
- `mapping_sets`
- `mapping_rules`
- `validation_runs`
- `validation_issues`
- `migration_previews`
- `reconciliation_results`

Raw upload rows should live in expiring object storage or an isolated temporary
store, not as arbitrary columns in the relational database.

### 11.5 Integration, UAT, and go-live

- `integrations`
- `integration_checks`
- `integration_test_runs`
- `uat_suites`
- `uat_cases`
- `uat_case_requirements`
- `uat_runs`
- `uat_results`
- `defects`
- `defect_retests`
- `signoffs`
- `readiness_policies`
- `readiness_checks`
- `readiness_calculations`
- `go_live_records`

### 11.6 Training, adoption, risk, and audit

- `training_assets`
- `training_sessions`
- `training_attendance`
- `adoption_metric_definitions`
- `adoption_measurements`
- `risks`
- `blockers`
- `comments`
- `attachments`
- `audit_events`

### 11.7 Traceability links

Use explicit link tables for important traceability instead of a generic
polymorphic relation where referential integrity matters. At minimum:

- requirement ↔ scope item;
- requirement ↔ configuration decision;
- requirement ↔ UAT case;
- requirement ↔ training asset;
- risk ↔ affected workstream or milestone;
- defect ↔ UAT result;
- readiness check ↔ supporting evidence.

## 12. Architecture

### 12.1 Recommended stack

Pin exact versions during repository bootstrap after checking current stable
releases.

- TypeScript with strict compiler settings.
- Next.js App Router for the web application and server endpoints.
- React for UI.
- PostgreSQL for durable relational data.
- Drizzle ORM and migrations.
- Zod schemas at every untrusted boundary.
- A small, accessible component system built from semantic HTML and Radix-style
  primitives where useful; avoid a visually generic admin template.
- TanStack Table only for data-heavy grids that need sorting and filtering.
- A standards-based CSV parser with streaming or bounded parsing.
- S3-compatible object storage for expiring uploads in hosted environments; a
  local adapter for development.
- Vitest for unit, contract, and integration tests.
- Playwright for browser workflows and accessibility smoke tests.
- GitHub Actions for CI.
- OpenTelemetry-compatible tracing or structured application events.

The hosting provider, authentication library, email provider, object-store
provider, and analytics service require ADRs before adoption. The core domain
must not depend directly on their SDK types.

### 12.2 Logical modules

```text
launchpath/
  app/                         # Routes and page composition
  modules/
    identity/
    portfolio-demo/
    projects/
    discovery/
    scope/
    migration/
    integrations/
    uat/
    readiness/
    training/
    delivery/
    audit/
    exports/
  components/                  # Shared accessible UI
  db/                          # Schema, migrations, queries, seeds
  domain/                      # Pure policies, state machines, calculations
  adapters/                    # Storage, auth, object store, telemetry
  fixtures/                    # Synthetic companies and CSVs
  tests/
  docs/
    architecture/
    product/
    operations/
  adr/
```

Domain policy modules must be importable and testable without starting Next.js,
PostgreSQL, a browser, or an external service.

### 12.3 Request boundaries

- Route handlers validate authentication, workspace membership, input schema,
  optimistic version, and permissions before calling domain/application logic.
- Queries always require an explicit workspace scope.
- Mutations return typed outcomes, not uncaught provider errors.
- File parsing runs in a bounded worker or background job once limits justify it.
- Audit events are created in the same database transaction as the business
  change whenever possible.
- Server logs use correlation IDs and redact file contents and sensitive fields.

## 13. Public demo and sandbox behaviour

- Seeded canonical projects are read-only and reset only through migrations or
  seed-version changes.
- **Try changes** creates an isolated copy associated with an anonymous random
  demo session.
- The browser stores only the opaque session identifier, not project data.
- Sandbox data expires after 24 hours by default and can be deleted immediately.
- A banner always identifies demo data and its expiry.
- Rate limits prevent automated creation of unlimited sandboxes.
- The demo offers a one-click reset that replaces only that disposable copy.
- Links to source code and architecture are visible but do not interrupt the
  core product flow.

## 14. Optional AI and RAG boundary

LaunchPath's core is deterministic and must remain fully useful without a model
API. An optional read-only implementation copilot may be added after the core
workflow is complete.

A proper retrieval-augmented generation implementation would:

1. ingest approved project artefacts, requirements, decisions, mappings,
   integration evidence, UAT results, risks, and training notes;
2. chunk and index them with workspace, project, entity, version, permission,
   and timestamp metadata;
3. retrieve relevant evidence using tenant-filtered hybrid search;
4. rerank and pass only the selected evidence to the model;
5. answer with record-level citations and links;
6. abstain when evidence is missing or conflicting;
7. evaluate retrieval recall, citation correctness, groundedness, refusal, and
   cross-tenant isolation using a synthetic question set;
8. remain read-only—no approvals, status changes, or go-live decisions.

Example questions:

- “Why is Northstar Freight not ready to go live?”
- “Which approved requirement caused the territory mapping rule?”
- “Show the evidence for the failed webhook readiness check.”
- “What customer actions are overdue this week?”

Do not call an LLM with the whole database and label it RAG. Retrieval,
grounding, citations, permissions, and evaluation are required.

## 15. Security, privacy, and abuse controls

- Public seeds contain synthetic data only.
- A file upload requires a declaration that the user is authorised to process
  it and that it contains no regulated or confidential production data.
- Validate MIME type, extension, size, encoding, row count, column count, and
  decompression behaviour; CSV is the only accepted MVP format.
- Store uploads under opaque keys, encrypt in transit and at rest, and apply
  automatic expiry.
- Do not render uploaded content as HTML.
- Escape spreadsheet formulas on export.
- Protect state-changing requests against CSRF where relevant.
- Use secure, HTTP-only, same-site cookies.
- Apply tenant filters in repository/query methods and test isolation.
- Sanitize filenames and never use them as storage paths.
- Never log file contents, credentials, session tokens, or private comments.
- Rate-limit authentication, sandbox creation, uploads, exports, and any model
  endpoint.
- Maintain dependency, secret, static-analysis, and license checks in CI.
- Provide a public `SECURITY.md` and private vulnerability-reporting path.

## 16. Testing strategy

### 16.1 Unit tests

- State transitions and permission policies.
- Readiness weights, denominators, gates, and caps.
- Mapping transformations and validation rules.
- Reconciliation math.
- Risk exposure and overdue calculations.
- CSV formula escaping and redaction utilities.

### 16.2 Contract and integration tests

- Route schemas and typed error contracts.
- Database constraints and workspace isolation.
- Audit event written with its mutation.
- Upload lifecycle and expiry adapter.
- Seed repeatability and migration integrity.
- Mock API/webhook failure scenarios.

### 16.3 Browser tests

- Explore both seeded projects without signing in.
- Follow the guided requirement-to-sign-off story.
- Clone a seed, change the controlled mapping, UAT, and risk outcomes, and see
  readiness plus session history update.
- Reset and delete the disposable copy while the canonical project remains
  unchanged.
- Keyboard navigation, focus order, labels, errors, and responsive layout.
- Public visitor cannot mutate the canonical seeds.

### 16.4 RAG evaluation, if built

- Synthetic gold questions with expected supporting record IDs.
- Retrieval recall@k and irrelevant-context rate.
- Citation precision and broken-link rate.
- Grounded-answer and correct-abstention tests.
- Prompt-injection fixtures stored inside project documents.
- Cross-workspace retrieval must remain zero.

## 17. Observability and operations

- Structured logs with request, workspace, project, user/session, and correlation
  identifiers, excluding sensitive content.
- Metrics for request errors, query latency, validation duration, sandbox count,
  upload expiry, export failures, and readiness recalculation.
- Traces across mutation, database transaction, audit write, and background job.
- Health checks distinguish application, database, object storage, and worker.
- Seed deployment and database migration are explicit release steps.
- Backups and restore tests are required before accepting non-demo user data.
- Error messages tell users what was preserved and what can be retried.

## 18. UX and visual direction

The application should feel like a calm implementation room rather than a
generic analytics dashboard.

- Use a restrained neutral palette with one confident accent and clear semantic
  colours for Ready, At risk, Blocked, and Needs decision.
- Prioritise project narrative: current phase, next decision, evidence, and
  blocker before decorative charts.
- Use dense tables only where comparison matters; use readable detail panels
  for decisions, mappings, and test evidence.
- Never rely on colour alone for status.
- Make traceability links visibly useful: a requirement should reveal related
  scope, decisions, tests, and training in one action.
- Use motion sparingly for orientation, state change, and drawers; honour
  `prefers-reduced-motion`.
- Avoid fake real-time feeds, glassmorphism-heavy admin templates, vanity charts,
  and empty AI chat boxes.

## 19. Success measures

### Portfolio measures

- A reviewer can understand the product and inspect a complete rollout in under
  five minutes.
- The public demo works without account creation or proprietary data.
- A technical reviewer can find schemas, policies, tests, ADRs, and CI quickly.
- At least one demo path shows a failed control becoming resolved with preserved
  evidence.
- Readiness explanations always match the deterministic calculation.

### Product measures for a later private beta

- Time from project creation to confirmed scope baseline.
- Percentage of requirements with UAT coverage.
- Percentage of critical decisions approved by due date.
- Migration validation error resolution time.
- UAT pass and retest cycle time.
- Readiness-gate age.
- Training completion and post-live adoption trend.

These metrics describe workflow health; they must not be presented as proof of
customer value without real research.

## 20. Definition of public-beta complete

LaunchPath is ready for a public portfolio beta when:

- both seeded projects tell coherent, internally consistent stories;
- the canonical seeds are read-only and sandbox clones are isolated and expiring;
- discovery, scope, decisions, mapping, integrations, UAT, readiness, training,
  adoption, risks, timeline, and audit are connected end to end;
- deterministic rules and state invariants have automated tests;
- the main browser journeys, disposable-sandbox lifecycle, and accessibility
  smoke tests pass in CI;
- no feature requires a paid model call or live third-party integration;
- security, privacy, deployment, and demo limitations are documented;
- a clean checkout can install, migrate, seed, test, build, and run from the
  README;
- GitHub Actions is green and the production deployment identifies its commit;
- the hosted release smoke passes against that commit and the release has an
  immutable version tag plus published notes;
- the product makes no unsupported claim about live migrations, AI autonomy, or
  real customer outcomes.

## 21. Deferred decisions requiring ADRs

- Package manager and exact toolchain versions.
- Hosting platform and deployment topology.
- Authentication and anonymous-session implementation.
- PostgreSQL provider and migration release process.
- Object storage and expiry mechanism.
- Background-job strategy for larger validations and exports.
- Component-system boundaries.
- Analytics and error-monitoring providers.
- Whether and when to add the RAG copilot.
- Embedding, retrieval, reranking, and model providers if RAG is approved.
- Open-source license and repository visibility timing.
