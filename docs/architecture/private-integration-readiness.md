# Private integration readiness

WP-10.4 adds an authenticated, workspace-scoped integration evidence room. It
does not extend the canonical public seed tables, call a provider, validate a
real customer system, or store credential values.

## Plan boundary

Every private plan carries the full integration checklist from specification
section 9.4:

- integration type, business purpose, owner, dependency, and environment;
- authentication method name and required scope names as metadata only;
- a reserved synthetic endpoint and bounded payload-schema description;
- exact retry count, timeout milliseconds, idempotency mode, per-minute rate
  limit, and signature-failure contract; and
- monitoring owner, rollback plan, criticality, and current fixture policy.

Only HTTPS hosts under `.invalid`, `.example`, or the exact `example.com` host
are accepted, using the default port or explicit `443`. User information,
percent encoding, every query string (including non-secret queries), fragments,
other protocols, ports, host suffixes, and subdomain lookalikes are rejected by
the same TypeScript and PostgreSQL policy. Private keys, bearer values,
JWT-shaped values, opaque token shapes, and generic credential/credentials/
secret/secrets/auth/authentication/authorization/API-key/token/password/
private-key/webhook-secret/signature/sig assignments and secret-bearing query
keys fail at the action/domain, repository, and PostgreSQL boundaries. An
assignment is parsed as a bounded left-hand key followed by `=` or `:`; it is
not compared with a finite list of whole labels. Both boundaries repeatedly
apply the same four-pass tolerant form decoder, split camel case and semantic
segments across dots, hyphens, underscores, brackets, and whitespace, then
classify exact sensitive segments and the fully collapsed alphanumeric key. The
collapsed scan recognizes terminal secret/token/credential/password/passwd/JWT/
signature roots, singular and plural forms, recursive `key`/`value` suffixes,
and the deliberate API-key/private-key/webhook-secret combinations. This also
closes collapsed client-secret, access-token, and refresh-token forms without a
finite prefix-pair table. Every decode pass normalizes `+`, decodes valid
non-NUL `%HH` bytes, and preserves malformed escapes; malformed percent triplets
become key token boundaries so they cannot hide a neighboring decodable segment.
After the fourth pass, any residual valid non-NUL `%HH` in the scanned value or
an assignment key is rejected fail-closed, even when the visible fragment looks
benign: semantics still encoded beyond the explicit bound cannot be proven
credential-free. Malformed-only escapes and `%00` retain tolerant behavior
because they contain no decodable non-NUL byte. Benign lookalikes such as
`tokenized_record`, `accessTokenizedRecord`, `secretary.contact`, and
`clientSecretary` remain ordinary descriptive labels. Errors and audit summaries
use generic, allowlisted messages and never echo rejected content.

Environment, authentication method, retry count, idempotency mode, rate limit,
and signature contract are structured fields rather than values inferred from
free prose. Payload schema is a bounded JSON object whose required properties
and scalar types are validated. Every check consumes the relevant structured
contract, so contradictory prose cannot make evidence pass.

Plan updates require the current optimistic version. Each successful create or
edit appends an immutable plan-version record containing the normalized complete
snapshot and its SHA-256 digest, then advances the editable head. Runs reference
the exact scoped `(integration, plan version)` record, so editing the head can
never alter the plan resolved by an old run. Reads recompute the snapshot digest
and compare the head with its referenced immutable version. Reads and writes
always require both workspace and project scope. Canonical public projects
remain read-only and use their existing tables and adapters.

Snapshot persistence, digesting, head/version equality, run-source verification,
and read-time verification all share one recursive stable JSON projection. It
sorts object keys at every depth (including payload-schema properties) and
normalizes set-like scope/schema lists, so PostgreSQL JSONB key reordering
cannot change identity or corrupt otherwise equivalent evidence.

A project holds at most 50 plans. Creation locks the scoped project row, counts
inside that transaction, and returns a typed limit result for plan 51. The
database trigger takes the same row lock and rejects direct bypasses; reaching
the limit never makes the 50 valid plans unreadable.

## Deterministic evidence

The runner is a pure domain function. There is deliberately no HTTP client,
provider SDK, webhook sender, DNS lookup, or endpoint fetch in the workflow.
Each supported fixture supplies versioned synthetic inputs and expected outputs.
Every check evaluates its relevant normalized plan metadata: endpoint and
environment, authentication method and scopes, JSON payload requirements,
timeout, retry budget, idempotency statement, rate limit, integration type, and
signature method. There are no presence-only or pin-only success checks. The
fixtures cover exactly:

1. connectivity;
2. authentication contract;
3. schema;
4. happy path;
5. malformed payload;
6. timeout;
7. retry;
8. duplicate delivery;
9. rate limit; and
10. signature failure.

Fixture version 1 has an explicit contract for every supported integration type;
none of the ten checks is marked not applicable:

| Type                    | Path                    | Authentication/scopes                         | Signature-failure contract            |
| ----------------------- | ----------------------- | --------------------------------------------- | ------------------------------------- |
| REST API                | `/v1/resources`         | OAuth client credentials / `resources:read`   | HMAC-SHA256 response signature        |
| Outbound webhook        | `/v1/events`            | OAuth client credentials / `events:write`     | HMAC-SHA256 delivery signature        |
| Inbound webhook         | `/v1/inbound-events`    | Signed webhook / `events:receive`             | HMAC-SHA256 sender signature          |
| SSO                     | `/v1/sso/assertions`    | SAML 2 / `assertions:consume`                 | Ed25519 assertion signature           |
| Scheduled file exchange | `/v1/file-exchanges`    | OAuth client credentials / `files:exchange`   | Ed25519 manifest signature            |
| Analytics export        | `/v1/analytics-exports` | OAuth client credentials / `analytics:export` | HMAC-SHA256 export-manifest signature |

Each type supplies its own required payload identity and malformed payload, so
schema, happy-path, malformed-payload, and duplicate-delivery evidence test a
real type-specific contract. The common fixture layer supplies deterministic
latency, retry statuses, and rate-limit burst. Targeted tests prove that every
type can reach Ready and that a mismatched signature contract produces failing
current evidence.

Every immutable run pins the integration-plan, fixture, check-policy, and runner
versions plus check type, actor, start/completion timestamps, exact attempts, a
finite safe evidence code, and SHA-256 evidence digest. The digest includes the
immutable plan-snapshot digest. The repository recomputes the expected outcome,
attempts, evidence code, snapshot digest, and run digest both before persistence
and on every read. PostgreSQL verifies the immutable scoped plan-version pins,
exact attempt shape, safe code grammar, and prevents later update or deletion.
One suite records all ten checks and its redacted audit event atomically.

## Readiness policy

Readiness policy version `1` evaluates every required check. The latest run for
the current exact plan/fixture/policy/runner pins must pass. Each check is named
as one of:

- `missing`, with no evidence link;
- `stale`, linked to the latest historical immutable run;
- `failing`, linked to the exact current failing run; or
- `passing`, linked to the exact current passing run.

Supported historical fixture, policy, and runner versions are separate from the
system-required current versions. This lets old valid evidence remain loadable
after an upgrade while it becomes stale for readiness. The integration is
`ready` only when all ten checks are passing for the current head and the
current system-required versions. Any plan or required version change makes
older runs historical. Re-execution appends evidence and never overwrites an
earlier run.

Current readiness evidence uses bounded latest-per-plan/check queries. Immutable
history is a workspace/project-scoped keyset page of at most 25 runs ordered by
execution timestamp and ID, backed by scoped current-evidence and history
indexes. The global page uses `(workspace, project, executed_at DESC, id DESC)`
and readiness uses
`(workspace, project, integration, check, executed_at DESC, id DESC)`, matching
their filters, distinct keys, and order exactly. Newest and older page controls
keep earlier evidence discoverable without loading an unbounded project history.

## Browser-test boundary

The browser harness intentionally runs without a private authentication
database. Adding a database, auth-secret, session bootstrap, and migration
lifecycle to the Next.js Playwright server would broaden WP-10.4's CI surface,
so the visual journey remains deliberately separate from persistence coverage. A
guarded `LAUNCHPATH_E2E_FIXTURES=enabled` support route is available only to the
Playwright development server. It server-renders the production
`IntegrationWorkbench` with visibly fictional authenticated-owner permissions
and the complete production workspace view model; it does not duplicate HTML in
the test. Coverage opens the actual plan editor and immutable history, checks
the plan facts and type contract, verifies narrow-screen overflow and 44-pixel
touch targets, and runs axe against that rendered component. With the flag
absent the support route returns not found.

The PostgreSQL integration harness supplies the complementary authorized
application journey. It seeds a fictional user, active membership, workspace,
and project, enters the real create/update/run server actions at their
authorized-runtime seam, and uses the real repositories for every operation. It
proves missing/ready/stale/ready transitions and immutable history, checks
redacted atomic audits, then changes the stored role to viewer and proves the
action is denied without a new audit. Separate PostgreSQL authentication tests
cover session creation; joining that session to the browser server remains
outside this packet's visual harness. CI already runs the Testcontainers suite
through `pnpm test` on the Docker-capable GitHub runner; no credentials or live
endpoints are involved.
