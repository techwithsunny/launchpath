# LaunchPath

LaunchPath is planned as a SaaS implementation control tower connecting customer
discovery, scope, configuration decisions, migration validation, integration
readiness, UAT, defects, sign-off, training, adoption, risks, and go-live
readiness.

This repository currently contains the **WP-1.3 audit timeline vertical slice**
on top of a strict TypeScript Next.js application, pure domain policies with
deterministic tests, pinned dependencies, matching local and GitHub Actions
quality checks, architectural decision records, and repository community and
security policies. It also defines provider-independent domain contracts,
evidence-controlled state machines, permission-policy interfaces, and the
versioned readiness-policy schema. PostgreSQL migrations, tenant-scoped
repositories, deterministic seed utilities, and atomic audit transactions are
implemented and integration-tested. The public landing page, responsive global
and project navigation, data-safety notice, build record, design tokens, and
accessible shared interface primitives are implemented. The fictional Juniper
Metrics project is installed through an idempotent, versioned seed and rendered
through a typed server-side query boundary. Its canonical project records are
read-only at the database boundary. Authentication, editable workflows, uploads,
integrations, and deployment are planned and are not implemented yet. Audit
events are project-scoped and append-only, public before/after summaries are
allow-listed at application and database boundaries, and Juniper activity links
only to descriptive records inside the public project.

## Requirements

- Node.js `24.19.0`
- pnpm `11.22.0`
- Docker Desktop or a compatible Docker engine for database integration tests

The exact versions are recorded in `.nvmrc`, `.node-version`, and
`package.json`.

## Local setup

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:3000` after the development server starts.

The public overview uses the same deterministic Juniper fixture as the database
seed, so it remains available without a local database. To inspect, apply, or
seed the PostgreSQL schema locally, follow
[docs/operations/database.md](docs/operations/database.md).

## Verification

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Run the complete current suite with:

```bash
pnpm verify
```

## Current structure

```text
app/                 Public pages and App Router composition
adr/                 Accepted architectural decisions
components/          Shared shell and accessible interface primitives
db/                  Drizzle schema, migrations, and PostgreSQL adapters
domain/              Pure contracts, policies, transitions, and calculations
docs/                Product, architecture, operations, and demo-data guides
modules/             Provider-independent application repository contracts
tests/               Deterministic unit and PostgreSQL integration tests
.github/workflows/   Locked CI verification
```

`spec.md` defines the product and technical requirements. `roadmap.md` defines
the work-packet delivery sequence. `codex-start-prompt.md` preserves the
original repository kickoff instructions.

## Data safety

WP-1.3 contains no real customer records, uploads, live credentials,
authentication, integrations, analytics, model APIs, or cloud services. Juniper
Metrics, RelayCRM, and every related person and record are visibly fictional and
synthetic. Database tests use disposable local credentials.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow and
[SECURITY.md](SECURITY.md) for private vulnerability reporting. Architecture
decisions and their status are indexed in [adr/README.md](adr/README.md).

## Next packet

WP-2.1 adds the versioned discovery questionnaire, confirmed requirements, and
their source-linked workflow.
