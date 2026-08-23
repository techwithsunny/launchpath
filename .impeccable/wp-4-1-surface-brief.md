# WP-4.1 integration readiness

- Scope: `/projects/juniper-metrics/integrations` for two fictional critical
  integrations.
- Mode: Operate. An integration lead compares readiness evidence with
  deterministic API/webhook contract fixtures and resolves missing required
  checks.
- Content proof: eleven readiness checks, all seven contract scenarios, explicit
  attempts, duplicate-delivery idempotency, one blocking observability gap, and
  credential aliases without values.
- Constraints: a failed required check blocks Ready; no credentials or private
  endpoints; status is textual; retry attempts are bounded.
- Direction: inventory records pair their checklist and contract-fixture
  evidence as two halves of one circuit. The memorable moment is the cover's 1
  Ready / 1 Blocked balance immediately explained by the missing evidence label.
- Unresolved: real provider connectivity and secrets remain out of scope.
