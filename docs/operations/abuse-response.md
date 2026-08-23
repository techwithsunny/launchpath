# Abuse response runbook

Use this runbook for sandbox floods, export scraping, hostile upload attempts,
or repeated malformed requests.

## Triage

1. Preserve only bounded metadata: timestamp, route, correlation/request ID,
   status, latency, and a one-way client-key digest. Never preserve bodies,
   cookies, credentials, file contents, or private comments.
2. Confirm whether the source is one client, a shared network, or broad traffic.
3. Check rate-limit rejections, active/expired sandbox counts, object-store
   growth, request errors, and database saturation.
4. Classify the impact: availability, unexpected cost, data exposure, or policy
   bypass. Any suspected exposure becomes an incident immediately.

## Containment

- Tighten the relevant edge limit or temporarily disable sandbox creation,
  uploads, exports, or a future model endpoint. Keep read-only canonical demo
  access available when safe.
- Run `pnpm sandbox:cleanup` to remove elapsed sessions and linked objects.
- Revoke or rotate a provider credential only through its provider; never paste
  the value into a ticket, terminal transcript, or commit.
- Do not block solely on raw IP when a shared network is plausible; prefer
  bounded route-specific limits and provider abuse controls.

## Recovery and follow-up

Verify the affected route, cleanup, storage, rate-limit, and data-safety checks.
Record the timeline, impact, containment, and a testable prevention change. If
the event exposed or may have exposed data, follow the incident runbook and the
private vulnerability process in `SECURITY.md`.
