# LaunchPath

LaunchPath is planned as a SaaS implementation control tower connecting customer
discovery, scope, configuration decisions, migration validation, integration
readiness, UAT, defects, sign-off, training, adoption, risks, and go-live
readiness.

This repository currently contains the **WP-0.3 foundation**: a strict
TypeScript Next.js application, pure domain policies with deterministic tests,
pinned dependencies, matching local and GitHub Actions quality checks,
architectural decision records, and repository community and security policies.
It also defines provider-independent domain contracts, evidence-controlled state
machines, permission-policy interfaces, and the versioned readiness-policy
schema. Product workflows, persistence, authentication, seed projects, uploads,
integrations, and deployment are planned and are not implemented yet.

## Requirements

- Node.js `24.19.0`
- pnpm `11.22.0`

The exact versions are recorded in `.nvmrc`, `.node-version`, and
`package.json`.

## Local setup

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://localhost:3000` after the development server starts.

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
app/                 Minimal App Router surface
adr/                 Accepted architectural decisions
domain/              Pure contracts, policies, transitions, and calculations
docs/                Product, architecture, operations, and demo-data guides
tests/unit/          Deterministic Vitest unit tests
.github/workflows/   Locked CI verification
```

`spec.md` defines the product and technical requirements. `roadmap.md` defines
the work-packet delivery sequence. `codex-start-prompt.md` preserves the
original repository kickoff instructions.

## Data safety

WP-0.3 contains no customer records, seeded companies, uploads, credentials,
database, authentication, live integrations, analytics, model APIs, or cloud
services. Future demo data must be visibly fictional and synthetic.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow and
[SECURITY.md](SECURITY.md) for private vulnerability reporting. Architecture
decisions and their status are indexed in [adr/README.md](adr/README.md).

## Next packet

WP-0.4 covers the PostgreSQL schema and repository boundaries. It has not been
started.
