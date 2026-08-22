# WP-4.2 UAT coverage

- Scope: `/projects/juniper-metrics/uat` for the fictional Juniper go-live
  suite.
- Mode: Operate. A test lead reconciles the 18-case suite against requirements,
  reads current immutable result totals, and inspects executable case detail.
- Content proof: 18 cases, four covered requirements, owner/test
  data/steps/expected fields, twelve result events, and the no-link exception
  policy.
- Constraints: reruns create new events; no requirement link needs an approved
  exception; coverage totals must reconcile; synthetic data only.
- Direction: an 18-case cover feeds a run strip, then a compact two-way coverage
  register and expanded case records. The memorable moment is 18 linked / 0
  exceptions matching the suite count.
- Unresolved: interactive result recording remains planned.
