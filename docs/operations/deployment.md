# Deployment and public release

ADR 0010 selects Vercel plus Neon for the public portfolio beta. Production is
available at <https://launchpath-navy.vercel.app>. This repository contains the
deploy configuration and release gates; account connection, secrets, domain
ownership, environment protection, and promotion remain external state and must
be verified during each release.

## One-time hosted setup

1. Import the private `techwithsunny/launchpath` GitHub repository into Vercel.
   Keep `main` as the production branch and enable PR previews. Protect preview
   deployments with Vercel Authentication; keep the public production domain
   accessible.
2. Connect Neon and use one isolated database branch per preview. Supply the
   pooled connection as `DATABASE_URL`; never copy it into repository files,
   build logs, release notes, or screenshots.
3. Configure production `NEXT_PUBLIC_SITE_URL` with the final HTTPS origin and a
   random `CRON_SECRET` of at least 16 characters. Enable Vercel system
   environment variables so `VERCEL_GIT_COMMIT_SHA` is rendered in `/about`.
4. Configure the GitHub `production` environment with required reviewers when
   the repository plan supports it. The current private-repository plan does not
   expose that enforcement; ADR 0012 accepts reviewed PR evidence plus green
   CI/Security checks for the portfolio beta only. Require the uniquely named
   GitHub checks before production promotion wherever the provider permits it.
5. Attach the final domain, then verify HTTPS, `robots.txt`, `sitemap.xml`, the
   manifest, icon, social preview, and no-index decisions for preview URLs.

No provider SDK enters the product. Vercel reads `vercel.json`; the existing
Postgres adapter receives Neon’s standard pooled URL.

## Preview deployment

Vercel creates a commit-specific deployment for each PR branch. Before review:

1. apply all migrations to the isolated preview database;
2. run `pnpm db:seed` against that branch;
3. verify `/api/health/ready` names application and database as healthy while
   unused storage/worker dependencies remain explicitly disabled;
4. run the critical public journey with
   `RELEASE_BASE_URL=<https-origin> pnpm release:smoke`;
5. review desktop/mobile layout and the Vercel build/source commit.

Preview data is synthetic and disposable. Never point a preview at production.

## Controlled production promotion

1. Merge only a reviewed stack whose CI and Security workflows are green.
2. Record the exact green `main` SHA and create the Vercel production build from
   that SHA.
3. Back up production, restore-test it in non-production, apply migrations, and
   seed only canonical synthetic records.
4. Confirm the deployment’s `/about` commit matches the recorded SHA.
5. Dispatch the `Release smoke` GitHub workflow with the HTTPS production URL
   and expected SHA. The job records its evidence against the `production`
   environment even when plan-level reviewer enforcement is unavailable.
6. Promote only after health, both public seeds, deterministic readiness,
   metadata, cron authorization, and the demo checklist pass.
7. Create the annotated `v0.7.0-beta.1` tag from that same main SHA and publish
   the GitHub Release from `docs/releases/v0.7.0-beta.1.md`. Do not claim a
   cryptographic tag signature unless a signing identity is configured and the
   signature is verified.

The repository remains private because that was the explicit construction
decision. Changing visibility is a separate action requiring explicit approval
after the history, licence, and data-safety gates are reviewed.

## Rollback

- For an application-only fault, remove the production alias or promote the last
  known green Vercel deployment, then open an incident linked by correlation.
- For a compatible schema release, roll application code back and leave the
  forward schema in place.
- For an incompatible or destructive data fault, stop mutations, follow the
  database restore decision, and do not promote until the restore is verified.
- Rotate `CRON_SECRET` or database credentials if either boundary may be
  exposed.

After rollback, rerun release smoke against the restored production URL and
record both deployed SHA and recovery decision.
