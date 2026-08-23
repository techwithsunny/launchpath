# WP-7.3 observability and operations

- Scope: health endpoints, safe request correlation, structured operational
  events, provider-neutral metrics/traces, synthetic uptime, and recovery
  runbooks.
- Mode: Operate. This packet has no new product surface; proof belongs at the
  runtime and operator boundaries.
- Content proof: component-specific codes, no-store health responses, correlated
  sandbox/job spans, seeded readiness journey, and exercised local restore.
- Constraints: no request bodies, record contents, tokens, addresses, filenames,
  connection strings, private comments, or raw exception text in telemetry.
- Direction: preserve the incumbent interface; operational trust is earned by
  precise failure boundaries and recovery evidence, not a decorative status
  dashboard.
- Unresolved: hosted telemetry provider, external monitor, alert routing, and
  provider-specific backup retention belong to WP-7.4.
