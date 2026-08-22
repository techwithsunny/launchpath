# LaunchPath

LaunchPath is planned as a SaaS implementation control tower connecting customer
discovery, scope, configuration decisions, migration validation, integration
readiness, UAT, defects, sign-off, training, adoption, risks, and go-live
readiness.

This repository currently contains **WP-0.1 only**: a strict TypeScript Next.js
foundation, one pure domain policy with a deterministic unit test, pinned
dependencies, and matching local and GitHub Actions quality checks. Product
workflows, persistence, authentication, seed projects, uploads, integrations,
and deployment are planned and are not implemented yet.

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
domain/              Pure framework-independent policies
tests/unit/          Deterministic Vitest unit tests
.github/workflows/   Locked CI verification
```

`spec.md` defines the product and technical requirements. `roadmap.md` defines
the work-packet delivery sequence. `codex-start-prompt.md` preserves the
original repository kickoff instructions.

## Data safety

WP-0.1 contains no customer records, seeded companies, uploads, credentials,
database, authentication, live integrations, analytics, model APIs, or cloud
services. Future demo data must be visibly fictional and synthetic.

## Next packet

WP-0.2 covers architecture decisions and repository hygiene. It has not been
started.
