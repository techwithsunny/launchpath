# LaunchPath threat model

- Status: implemented controls reviewed through WP-9.5
- Scope: public demo, anonymous sandbox, future uploads, exports, authenticated
  workspace authorization, tenant isolation, and the approved evidence corpus
- Data classification: public synthetic demo data; opaque session secrets;
  future private workspace evidence

## Assets and trust boundaries

1. The public browser is untrusted. It receives rendered synthetic records and,
   for an active sandbox, one secure HTTP-only opaque token.
2. App Router handlers validate untrusted bodies, origin metadata, and session
   scope before calling application services.
3. Deterministic domain policy accepts typed data and never imports framework,
   database, authentication, or provider SDK types.
4. PostgreSQL stores workspace-scoped records, append-only audit evidence,
   sandbox token digests, rate-limit counters, and expiring sandbox snapshots.
5. Object storage accepts only opaque keys. File names remain display metadata
   and never become storage paths.
6. GitHub Actions is a release trust boundary. Actions and toolchain versions
   are pinned; permissions default to read-only.
7. Corpus document text is untrusted evidence. Approval, canonicalization,
   workspace/project scope, access metadata, and lifecycle state are trusted
   boundaries; document prose never defines permissions or application policy.

## Threats and controls

| Surface               | Abuse or failure                                                                          | Current control                                                                                                                                                                                                        | Verification                                    |
| --------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Public canonical demo | Visitor mutates a canonical project                                                       | Public adapters expose reads; database triggers reject update/delete against canonical projects                                                                                                                        | PostgreSQL integration suite                    |
| Anonymous sandbox     | Token theft or database row disclosure                                                    | 256-bit opaque HTTP-only SameSite cookie; production `__Host-` name; only SHA-256 digest persists; 24-hour expiry                                                                                                      | sandbox service and cookie-policy tests         |
| Anonymous sandbox     | Cross-session read or mutation                                                            | Every read resolves one token digest to one isolated snapshot; no browser project identifier grants access                                                                                                             | isolation unit tests                            |
| Anonymous sandbox     | CSRF or cross-site mutation                                                               | State-changing routes require a matching `Origin`; `Sec-Fetch-Site`, when present, must be `same-origin`                                                                                                               | request-guard tests                             |
| Anonymous sandbox     | Automated creation or storage exhaustion                                                  | Persisted per-client creation window, bounded snapshot, cleanup job, immediate reset/delete, linked-object deletion                                                                                                    | rate-limit and idempotent cleanup tests         |
| Upload boundary       | Disguised binary, archive bomb, invalid encoding, excessive dimensions, or path traversal | CSV extension/MIME, uncompressed signature, fatal UTF-8, NUL, byte/row/column/cell limits, synthetic-data declaration, safe display name, opaque object key                                                            | upload-abuse and local-storage tests            |
| Export                | Spreadsheet formula injection or automated scraping                                       | formula-prefix neutralisation, fictional-data header row, fixed-window export limit, `nosniff`, attachment disposition, no-store                                                                                       | export tests and route headers                  |
| Authentication        | Session fixation, weak cookies, credential leakage, open redirect, privilege bypass       | Better Auth scrypt hashes, rotating database sessions, signed HTTP-only cache, CSRF/origin checks, database request limits, local-only returns; identity grants no workspace access                                    | auth boundary, schema, and provider smoke tests |
| Workspace access      | Identity-only access, suspended membership, role escalation, or workspace enumeration     | application-user mapping grants no access; active same-workspace membership and deterministic role/action policy are checked server-side; inaccessible rooms return no record                                          | permission unit and PostgreSQL membership tests |
| Project templates     | Mutable published provenance, cross-workspace cloning, or canonical-project impersonation | workspace-owned immutable versions; scoped source lookup; one audited creation transaction; server-owned canonical flag                                                                                                | template policy and PostgreSQL creation tests   |
| Editable workflows    | Stale overwrite, untraced requirement, published-history rewrite, or partial audit        | every action re-resolves session, membership, role, workspace, project, and record version; sources must be confirmed and scoped; published baselines are immutable; mutations and redacted audits share a transaction | workflow policy and PostgreSQL lifecycle tests  |
| Tenant isolation      | Cross-workspace query or reference                                                        | repository methods require workspace scope; composite foreign keys reject cross-workspace records; audited mutations are atomic                                                                                        | PostgreSQL isolation suite                      |
| Audit/public records  | Secret or private comment disclosure                                                      | allowlisted scalar summaries, sensitive-value rejection, database check, no raw body logging                                                                                                                           | redaction and PostgreSQL tests                  |
| Browser               | Framing, MIME sniffing, referrer leakage, or unnecessary device APIs                      | CSP, frame ancestors, COOP/CORP, `nosniff`, no-referrer, restrictive permissions policy                                                                                                                                | security-header tests                           |
| Repository            | Credential or real email committed in current tree/history                                | TruffleHog full-history scan plus repository policy scan for high-confidence credentials and non-synthetic email domains                                                                                               | CI and Security workflows                       |
| Evidence corpus       | Cross-workspace evidence, stale/deleted chunks, or document-borne prompt instructions     | SQL workspace/project scope, active-document join, application visibility/tag policy, durable lineage, inert marked injection fixtures, no model endpoint                                                              | corpus policy and PostgreSQL lifecycle tests    |

## Residual risks

- The process-local export limiter is defence in depth, not a distributed edge
  limit. WP-7.4 must configure equivalent hosting/WAF policy before public
  release.
- The local object-store adapter is for development and tests. Public uploads
  remain disabled until a hosted encrypted expiring store is configured.
- CSP permits inline scripts and styles required by the current Next.js render.
  A nonce-based policy is a future hardening option.
- Anonymous sessions intentionally do not provide identity assurance. They must
  never expose private workspace data.
- Better Auth is pinned behind one adapter and requires a manual authentication
  smoke plus contract verification for every upgrade.
- Database-backed authentication limits are shared across app instances but do
  not replace edge abuse controls. The authenticated v1 release gate must verify
  Vercel rate-limit behavior in the deployed environment.
- WP-8.1 contains no retrieval, prompt construction, tool execution, answer, or
  model call. Prompt-injection resistance beyond scoped inert fixture storage
  must be evaluated before any later model endpoint ships.

## Review triggers

Re-review this model before membership mutation, public uploads, a new export,
an external integration, an analytics provider, or any model endpoint ships.
