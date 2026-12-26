# LaunchPath

LaunchPath is a SaaS implementation control tower that connects discovery,
scope, configuration decisions, data migration, integrations, UAT, defects,
sign-off, training, adoption, risks, readiness, and go-live handover.

The repository contains the released v0.7 public portfolio beta through M7, the
optional WP-8.1 evidence-corpus foundation, and the M9 authenticated-v1
foundation released on `main`:

- two complete, visibly fictional canonical projects;
- deterministic, versioned readiness policy with named gates and caps;
- public evidence trails from project summary to bounded source records;
- an isolated 24-hour anonymous sandbox with reset, delete, rate limiting, and
  idempotent cleanup;
- a keyboard-accessible five-minute guided implementation route;
- a reviewer-facing case study with real application captures, architecture,
  trade-offs, testing, privacy, limitations, roadmap, and source-linked
  deployment record;
- blocking accessibility, responsive, performance, security, data-safety,
  health, synthetic uptime, backup/restore, and release-smoke evidence.

The public application is live on Vercel with Neon-backed disposable sandboxes.
M9 is merged. It adds the Better Auth session boundary, application-user
mapping, private workspace creation, active membership resolution, enforced role
permissions, audited versioned project templates, atomic private project
creation with immutable provenance, and editable discovery and scope with
traceable sources and immutable published baselines. M10's code is here too:
private CSV uploads, versioned column mappings, validation and reconciliation
runs, integration readiness checks, and an import and export lifecycle that only
simulates imports. It hasn't been tested with a hosted storage bucket. M11 takes
a private project the rest of the way: decisions, UAT, defects and retests,
plan, training, sign-off, readiness worked out from the project's own records,
the go-live decision, and numbered handovers that never change once issued.

M12 adds what a team needs to run a workspace: single-use invitation links, role
changes, suspension and removal with an access log, in-product notices, an
account page with deletion, workspace settings and closure, and error reports
that store no message, name, or address.

Accounts and private uploads are switched off on the public site, so run the app
locally to try private workspaces. Optional WP-8.1 adds the approved, versioned,
permission-aware corpus and ingestion boundary; retrieval, reranking, citations,
evaluation, and model calls have not started. Core behaviour uses no model API.

## Start here

- Product demo: `/projects`
- Guided reviewer route: `/tour`
- Portfolio case study: `/about`
- Architecture decisions: [adr/README.md](adr/README.md)
- Database operations:
  [docs/operations/database.md](docs/operations/database.md)
- Deployment and release:
  [docs/operations/deployment.md](docs/operations/deployment.md)
- Evidence corpus and ingestion:
  [docs/architecture/evidence-corpus.md](docs/architecture/evidence-corpus.md)
- Interview demo script:
  [docs/portfolio/demo-script.md](docs/portfolio/demo-script.md)
- Production: <https://launchpath-navy.vercel.app>
- Licence: [MIT](LICENSE)

## Requirements

- Node.js `24.24.0`
- pnpm `11.22.0`
- Docker Desktop or a compatible Docker engine for database integration tests

`.nvmrc` and `.node-version` pin the Node.js version used in development and CI.
`package.json` accepts any Node.js 24 release and pins pnpm.

## Local setup

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:3000`. Public canonical projects use the same
deterministic fixtures as the database seeds, so read-only review does not need
a local database. The disposable sandbox API requires `DATABASE_URL`; the
documented local database can be started and migrated with:

```bash
pnpm db:up
DATABASE_URL=postgresql://launchpath:launchpath_local_only@localhost:54329/launchpath pnpm db:migrate
```

## Verification

Every work packet must pass:

```bash
pnpm format:check
pnpm lint
pnpm licenses:check
pnpm typecheck
pnpm test
pnpm build
pnpm browser:check
```

`pnpm verify` runs the same repository-wide quality gate. The PostgreSQL suite
uses a disposable Testcontainers database and verifies migration, workspace
isolation, scoped foreign keys, canonical read-only protection, and atomic
audited mutation boundaries.

## Structure

```text
app/                 Runtime validation, routes, and page composition
components/          Shared shell, interface primitives, and guided-tour UI
domain/              Pure policies, state transitions, and calculations
modules/             Application use cases and provider-independent ports
db/                  Drizzle schema, migrations, scoped repositories, seeds
adapters/             Portfolio, storage, and runtime provider adapters
tests/               Deterministic unit and PostgreSQL integration tests
adr/                 Accepted architectural decision records
docs/                Architecture, operations, portfolio, and demo-data guides
.github/workflows/   CI, security, and dependency automation
```

`spec.md` is the product and technical source of truth. `roadmap.md` owns the
delivery sequence. ADR 0012 defines the shipped portfolio-beta boundary and the
post-beta product backlog.

## Data safety

Every public company, person, date, record, file, and outcome is fictional and
synthetic. Canonical seeds are read-only. Sandbox tokens are opaque and stored
as digests; sandbox data expires after 24 hours by default. Never add customer
data, personal information, credentials, private emails, or proprietary material
to this repository.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow and
[SECURITY.md](SECURITY.md) for private vulnerability reporting.
