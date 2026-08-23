# Observability and runtime health

WP-7.3 adds provider-neutral operational evidence. It does not choose a hosted
telemetry vendor; a deployment adapter can forward the same safe events,
metrics, and spans later.

## Health endpoints

- `GET /api/health/live` proves the Next.js process can serve a request.
- `GET /api/health/ready` reports application, database, object-storage, and
  worker state independently. Required failures return `503`; dependencies not
  configured for the static public demo are explicitly `disabled`, not healthy.
- Both responses disable caching and return the same safe `x-correlation-id`
  that appears in the response body and structured operational events.

Readiness checks never return connection strings, paths, worker responses,
exception messages, request bodies, file contents, or record values. Failure
codes are bounded identifiers such as `database_unavailable`.

## Safe telemetry contract

Structured logs accept only event, route/method, workspace, project, internal
session, correlation, component, outcome, duration, and error-code fields. Never
log cookies, tokens, client addresses, request bodies, uploaded content,
filenames, private comments, exception messages, or arbitrary metadata.

The provider-neutral metric vocabulary covers request errors, query latency,
validation duration, sandbox count, upload expiry, export failure, readiness
recalculation, and background-job duration. Trace helpers join mutation,
database, audit, and job spans through correlation IDs without record content.
In-memory points are diagnostic scaffolding; a hosted adapter must export them
to durable metrics before production.

## Synthetic uptime

`pnpm browser:check` includes the public landing → Juniper project → go-live
readiness journey. It verifies the `91` deterministic readiness evidence, not
only an HTTP status. A hosted monitor should run that journey from outside the
deployment and alert separately from `/api/health/ready`.

## Operator triage

1. Capture the response `x-correlation-id` and timestamp.
2. Check liveness, then readiness. The named failed component determines the
   first runbook: application release, database, storage, or worker.
3. Search safe structured events by correlation. Do not add content to logs to
   make an incident easier to search.
4. Preserve user-visible state and return retry guidance. Roll back only under
   the database runbook’s compatibility rules.
