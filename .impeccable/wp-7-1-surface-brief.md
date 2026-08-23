# WP-7.1 security and privacy hardening

- Scope: browser headers, anonymous sandbox mutation/session boundary, public
  handover export, CSV validation, expiry messaging, CI policy, threat model,
  and abuse/incident runbooks.
- Mode: Protect. The visible application remains unchanged except that an active
  sandbox names its final-hour expiry alert; controls live primarily at HTTP,
  domain, database, repository, workflow, and operational boundaries.
- Content proof: same-origin guards, production `__Host-` cookie, secure header
  set, export limit, compressed/NUL upload rejection, formula neutralisation,
  repository history scan, threat table, and response runbooks.
- Constraints: never expose a token, raw client address, request/file body,
  private comment, credential, or real personal data in UI, logs, fixtures,
  tests, documentation, or incident evidence.
- Direction: preserve the incumbent interface. Security status is communicated
  only where it helps an operator act—expiry in the sandbox—rather than adding
  decorative trust badges.
- Unresolved: distributed edge export limiting, nonce-based CSP, hosted object
  storage, and authenticated-session rotation remain release/provider work.
