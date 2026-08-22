# Contributing to LaunchPath

LaunchPath is being delivered one roadmap work packet at a time. Before making a
change, read `spec.md`, `roadmap.md`, the repository `AGENTS.md`, and the
accepted decisions in `adr/`.

## Development workflow

1. Create a focused branch from the intended base branch.
2. Keep the change inside one roadmap packet and label future behaviour as
   planned.
3. Use only visibly fictional, synthetic data and never commit credentials.
4. Add deterministic tests for domain policies and failure paths.
5. Run `pnpm verify` before opening a pull request.
6. Complete the pull-request template, including data-safety and architecture
   checks.

Dependencies must use exact versions and remain lockfile-backed. New provider
SDKs require an accepted ADR and an adapter boundary unless the ADR records why
an adapter would add no value.

## Commit and review expectations

- Write focused commits in imperative form.
- Explain behaviour changes, verification, and deferred decisions in the pull
  request.
- Do not weaken workspace isolation, auditability, or deterministic transition
  rules to make a test pass.
- Treat accessibility, responsive behaviour, and reduced motion as acceptance
  criteria rather than optional polish.

By participating, you agree to follow `CODE_OF_CONDUCT.md`.
