## Summary

Describe the user-visible or architectural outcome and name the roadmap packet.

## Verification

- [ ] `pnpm format:check`
- [ ] `pnpm lint`
- [ ] `pnpm typecheck`
- [ ] `pnpm test`
- [ ] `pnpm build`

## Safety and boundaries

- [ ] Data is visibly fictional and synthetic; no secrets or private data were
      added.
- [ ] Domain code remains free of framework, database, ORM, and provider SDK
      types.
- [ ] Provider-dependent choices have an interface boundary or an accepted ADR.
- [ ] New data access requires explicit workspace scope.
- [ ] Planned behaviour is labelled as planned.

## Review notes

Call out risks, migrations, accessibility considerations, screenshots, and
deferred decisions.
