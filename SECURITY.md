# Security policy

## Reporting a vulnerability

Do not open a public issue for a suspected vulnerability. Use GitHub's private
security advisory flow for this repository:

1. Open the repository's **Security** tab.
2. Select **Advisories** and **Report a vulnerability**.
3. Include affected versions, reproduction steps, impact, and any suggested
   remediation.

If GitHub does not show the private reporting option, contact the repository
owner privately through the verified contact method on their GitHub profile. Do
not include credentials, real customer data, or exploit data in public channels.

## Supported versions

LaunchPath is pre-release software. Only the latest commit on `main` receives
security fixes. Public portfolio surfaces accept synthetic data only; real
customer, personal, regulated, confidential, or proprietary data is out of
scope.

## Scope and response

Relevant reports include cross-workspace access, canonical-seed mutation, secret
or private-data exposure, unsafe file handling, authentication or permission
bypass, and audit-record tampering. The maintainer will acknowledge a complete
report, assess severity, coordinate a fix privately, and disclose after
remediation when appropriate. No fixed response-time SLA is promised for this
portfolio-stage project.

The maintainer targets an acknowledgement within three business days and a
severity assessment within seven, but these are targets rather than contractual
SLAs. See `docs/security/threat-model.md` for current controls and residual
risks.
