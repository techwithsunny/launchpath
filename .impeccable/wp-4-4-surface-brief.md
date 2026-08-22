# WP-4.4 sign-off

- Scope: `/projects/juniper-metrics/uat/sign-off` for formal fictional Juniper
  UAT acceptance.
- Mode: Operate. A reviewer confirms configured signer roles, current scope and
  policy versions, known issues, and explicit statements before trusting the
  acceptance gate.
- Content proof: two required roles, two current signatures, one known issue,
  scope v3, readiness policy 1.0.0, and retained superseding history.
- Constraints: no passing test or elapsed date infers sign-off; rejection and
  superseding remain append-only; a material scope change invalidates only an
  affected signature; synthetic data only.
- Direction: a policy strip anchors the version boundary between the cover and
  signer records. The memorable moment is the earlier customer signature,
  superseding event, and explicit v3 re-signature remaining in one history.
- Unresolved: interactive signing and signer configuration remain planned.
