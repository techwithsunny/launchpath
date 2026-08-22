# ADR 0001: Application stack and toolchain

- Status: Accepted
- Date: 2026-08-22
- Packet: WP-0.2

## Context

LaunchPath needs a strict, reviewable web foundation whose domain policies can
run without a framework, browser, database, or provider SDK. Repository setup
must be reproducible locally and in GitHub Actions.

## Decision

Use strict TypeScript, React, and the Next.js App Router for the web
application. Use pnpm with a frozen lockfile, Vitest for deterministic unit and
contract tests, ESLint plus TypeScript for static analysis, Prettier for
formatting, and GitHub Actions for CI. Exact runtime and package versions live
in `package.json`, `.nvmrc`, `.node-version`, and `pnpm-lock.yaml`.

Keep deterministic rules in `domain/`, route and page composition in `app/`, and
provider implementations behind ports in `adapters/` or their owning module.
Server Components are the default; client code is introduced only for actual
interaction.

## Consequences

- Clean installs and CI use the same pinned dependency graph.
- Next.js types and runtime APIs cannot leak into pure domain contracts.
- Dependency changes are explicit pull requests and include the lockfile.
- Playwright, Drizzle, and boundary validators are added only in the packet that
  first needs them.
