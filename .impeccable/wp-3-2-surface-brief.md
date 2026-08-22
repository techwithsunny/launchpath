# WP-3.2 mapping editor

- Scope: the fictional Juniper Metrics mapping workspace at
  `/projects/juniper-metrics/data-migration/mappings`.
- Mode: Operate. An implementation lead selects a versioned object mapping,
  audits every source/rule/target relationship, and checks a bounded synthetic
  preview before a run.
- Content proof: five mapping sets, all ten supported deterministic transform
  types, composition status, and one repeatable preview output.
- Constraints: inherit the LaunchPath implementation-ledger world; keep raw
  source data out of the page; preserve horizontal table access on narrow
  screens; status cannot depend on colour alone.
- Direction: a mapping index feeding a ruled transformation sheet. The memorable
  moment is a readable three-column source → rule → target explanation beside a
  repeatability statement.
- Unresolved: interactive draft editing and persistence remain planned beyond
  this canonical read-only evidence surface.
