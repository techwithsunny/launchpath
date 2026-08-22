# WP-4.3 defects and retests

- Scope: `/projects/juniper-metrics/uat/defects` for the fictional Juniper UAT
  run.
- Mode: Operate. A test lead confirms the severity gate, follows ownership and
  fix targets, and audits closure evidence without losing failed history.
- Content proof: two defects, two immutable retest events, one resolved S1, one
  approved S3 known-issue exception, and an explicit clear S1 gate.
- Constraints: a passing retest or approved exception is required for closure;
  any open S1 hard-blocks readiness; synthetic data only.
- Direction: the gate is readable in the cover, followed by a sparse register
  where each defect carries its own evidence trail. The memorable moment is the
  failed-to-passed retest sequence remaining visible after closure.
- Unresolved: interactive defect recording and retest mutation remain planned.
