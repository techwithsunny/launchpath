# LaunchPath repository conventions

## Source of truth

- Treat `spec.md` as the product and technical source of truth and `roadmap.md`
  as the delivery sequence. Stop and surface conflicts before editing.
- Work one roadmap packet at a time. Keep planned behaviour labelled as planned.
- Pin dependencies exactly and update them intentionally.

## Architecture boundaries

- Keep deterministic domain policies in `domain/`; they must not import Next.js,
  database, ORM, authentication, or provider SDK types.
- Keep route and page composition in `app/`. Validate every future untrusted
  runtime boundary before calling domain or application logic.
- Require an explicit workspace scope for future data access. Commit meaningful
  mutations and their audit events together where possible.
- Readiness and state transitions are deterministic and versioned, never decided
  by an LLM.

## Data safety

- Use only visibly fictional, synthetic data. Never add real customer data,
  personal information, credentials, private emails, or proprietary material.
- Never store API keys or live credential values in implementation records.
- Canonical public seeds are read-only; future sandbox changes must remain
  isolated and expiring.

## Verification

Run before completing a packet:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```
