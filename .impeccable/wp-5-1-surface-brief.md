# WP-5.1 readiness engine

- Scope: `/projects/juniper-metrics/go-live` for the fictional Juniper current
  readiness calculation.
- Mode: Operate. A go-live reviewer reconciles final score, raw score, active
  caps, seven weighted dimensions, denominator exceptions, and the records that
  changed since the previous stored calculation.
- Content proof: policy 1.0.0, immutable calculations at 64 and 91, seven
  dimensions totaling 100% weight, zero active gates, one audited N/A record,
  and four changed evidence records.
- Constraints: the final displayed score is always capped; fixed-point policy
  owns every result; N/A requires reason plus audit event; missing or blocked
  evidence earns zero; synthetic data only.
- Direction: an oversized final 91 faces the compact 64-to-91 evidence story,
  then a raw/cap/final proof strip leads into seven expanded paper registers.
  The memorable moment is the entire number being inspectable without opening
  another view.
- Unresolved: interactive recalculation remains planned.
