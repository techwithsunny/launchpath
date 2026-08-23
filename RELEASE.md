# Public beta release checklist

- [ ] All stacked packet PRs are reviewed and merged in order.
- [ ] CI and Security are green on the recorded `main` SHA.
- [ ] Vercel preview and protected production environments are configured.
- [ ] Neon preview isolation and pooled production `DATABASE_URL` are verified.
- [ ] Backup/restore exercise passes before migration.
- [ ] `NEXT_PUBLIC_SITE_URL`, `CRON_SECRET`, and system commit variables are
      set.
- [ ] Both public seeds and deterministic readiness work without authentication.
- [ ] Health, cron authorization, metadata, robots, sitemap, icon, and social
      preview are checked on the final domain.
- [ ] Protected `Release smoke` passes against the matching deployed SHA.
- [ ] Interview demo checklist passes on desktop and mobile.
- [ ] `v0.7.0-beta.1` is tagged from that same green main SHA.
- [ ] Repository visibility remains private unless separately approved after
      history, data-safety, and licence review.
