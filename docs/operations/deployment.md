# Deployment and public release

ADR 0010 selects Vercel plus Neon for the public portfolio beta. Production is
available at <https://launchpath-navy.vercel.app>. This repository contains the
deploy configuration and release gates; account connection, secrets, domain
ownership, environment protection, and promotion remain external state and must
be verified during each release.

## One-time hosted setup

1. Import the `techwithsunny/launchpath` GitHub repository into Vercel. Keep
   `main` as the production branch and enable PR previews. Protect preview
   deployments with Vercel Authentication; keep the public production domain
   accessible.
2. Connect Neon and use one isolated database branch per preview. Supply the
   pooled connection as `DATABASE_URL`; never copy it into repository files,
   build logs, release notes, or screenshots.
3. Configure production `NEXT_PUBLIC_SITE_URL` with the final HTTPS origin and a
   random `CRON_SECRET` of at least 16 characters. Enable Vercel system
   environment variables so `VERCEL_GIT_COMMIT_SHA` is rendered in `/about`.
4. Configure the GitHub `production` environment with required reviewers when
   the repository plan supports it. ADR 0012 accepts reviewed PR evidence plus
   green CI/Security checks for the portfolio beta only. Require the uniquely
   named GitHub checks before production promotion wherever the provider permits
   it.
5. Attach the final domain, then verify HTTPS, `robots.txt`, `sitemap.xml`, the
   manifest, icon, social preview, and no-index decisions for preview URLs.
6. Create a dedicated **private** S3 bucket in `us-east-1`. Enable Block Public
   Access, bucket-owner-enforced ownership, default SSE-S3, a bucket policy that
   denies non-TLS/non-`AES256` writes, and a one-day Lifecycle expiration rule;
   keep versioning and Object Lock disabled so deletion removes content rather
   than leaving a retained version. Grant one restricted application identity
   GetObject, PutObject, DeleteObject, and bucket-level ListBucket solely so the
   readiness HeadBucket probe can run. Configure exact browser origins in bucket
   CORS for `PUT` with `Content-Type`, `If-None-Match`, and
   `x-amz-server-side-encryption` headers. Set the `AWS_*`, `S3_UPLOAD_*`, and
   bounded `UPLOAD_*` values from `.env.example` in Vercel without printing
   credentials. For another S3-compatible provider, set the explicit HTTPS
   endpoint only after verifying every ADR 0014 compatibility control. Record
   the retained review under a safe `S3_UPLOAD_CONTROL_EVIDENCE_ID`; without it
   readiness remains degraded and all new reservation/grant issuance stays
   paused even when credentials parse. Existing completion, deletion, and
   cleanup remain enabled. Keep `UPLOAD_GLOBAL_DAILY_LIMIT` at or below its hard
   maximum of 800 so the 1,000-record cleanup drain retains retry capacity.
   Confirm `/api/jobs/private-upload-cleanup` appears as a daily cron and that
   `CRON_SECRET` protects manual invocation. The same bounded drain removes
   expired, revoked, failed, and delete-pending WP-10.5 interim evidence
   objects; their authenticated download references fail closed after fifteen
   minutes even before physical object cleanup runs.

The AWS SDK stays behind storage adapters; no provider type crosses the
application-owned object-store boundary. Vercel reads `vercel.json`; the
existing Postgres adapter receives Neon’s standard pooled URL.

## Preview deployment

Vercel creates a commit-specific deployment for each PR branch. Before review:

1. apply all migrations to the isolated preview database;
2. run `pnpm db:seed` against that branch;
3. verify `/api/health/ready` names application and database as healthy and
   private object storage as degraded until its isolated bucket control review
   is recorded, then reachable only after the live HeadBucket probe succeeds;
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
   metadata, cron authorization, and the demo checklist pass. For WP-10.1, also
   upload and remove one visibly synthetic CSV, confirm no presigned URL is
   rendered after the PUT or persisted, retry deletion after the five-minute
   grant expiry, and exercise the cleanup endpoint against an expired preview
   reservation. Alert on the cleanup endpoint's `attention-required` response;
   it exposes retry counts and `backlogRemaining` after draining up to 1,000
   records per run.

The configured authenticated upload/delete journey in step 6 is a deployment
smoke requirement. Repository browser checks cover the anonymous/public denial,
responsive intake layout, and accessibility, but do not claim to have exercised
live hosted credentials, bucket CORS, private policy, encryption, or Lifecycle.

7. Create the annotated `v0.7.0-beta.1` tag from that same main SHA and publish
   the GitHub Release from `docs/releases/v0.7.0-beta.1.md`. Do not claim a
   cryptographic tag signature unless a signing identity is configured and the
   signature is verified.

The repository is public under the MIT licence. The owner approved that on 25
December 2026, after the history, licence, and data-safety checks.

## Switching on accounts

Accounts are off in production until the owner decides otherwise. Turning them
on needs, in this order:

1. migrations through `0037` applied after a backup and a tested restore;
2. `BETTER_AUTH_SECRET` (at least 32 random characters) and `BETTER_AUTH_URL`
   set to the exact HTTPS origin, entered in Vercel by the owner;
3. a deployment, then one full pass with two made-up accounts: sign up, create a
   workspace, invite, join, change a role, suspend, close, and delete the
   account;
4. a check that sign-in is rate limited on the deployed site, not only locally;
5. release notes and `/about` changed to name what is now live.

Uploads stay off until the storage steps above are done. Without them the
private project pages work, but files can't be added.

## Rollback

- For an application-only fault, remove the production alias or promote the last
  known green Vercel deployment, then open an incident linked by correlation.
- For a compatible schema release, roll application code back and leave the
  forward schema in place.
- For an incompatible or destructive data fault, stop mutations, follow the
  database restore decision, and do not promote until the restore is verified.
- Rotate `CRON_SECRET` or database credentials if either boundary may be
  exposed.
- Revoke the S3 identity, disable private upload issuance, and inspect the
  dedicated bucket if object-store access may be exposed. Keep cleanup retry
  evidence; never paste a presigned URL or credential into an incident record.

After rollback, rerun release smoke against the restored production URL and
record both deployed SHA and recovery decision.
