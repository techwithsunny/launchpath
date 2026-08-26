# Architecture decision records

ADRs are immutable records of material choices. A later decision supersedes an
earlier one instead of rewriting its history.

| ADR                                                  | Decision                          | Status                    |
| ---------------------------------------------------- | --------------------------------- | ------------------------- |
| [0001](0001-application-stack-and-toolchain.md)      | Application stack and toolchain   | Accepted                  |
| [0002](0002-postgresql-and-data-boundaries.md)       | PostgreSQL and data boundaries    | Accepted                  |
| [0003](0003-authentication-boundary.md)              | Authentication boundary           | Accepted                  |
| [0004](0004-anonymous-demo-sessions.md)              | Anonymous demo sessions           | Accepted                  |
| [0005](0005-hosting-topology.md)                     | Hosting topology                  | Accepted; vendor deferred |
| [0006](0006-object-storage-boundary.md)              | Object-storage boundary           | Superseded for hosted use |
| [0007](0007-audited-transactions.md)                 | Audited transactions              | Accepted                  |
| [0008](0008-ui-system.md)                            | UI system                         | Accepted                  |
| [0009](0009-license-and-visibility.md)               | License and repository visibility | Accepted                  |
| [0010](0010-vercel-neon-release-topology.md)         | Vercel and Neon release topology  | Accepted for public beta  |
| [0011](0011-permission-aware-evidence-corpus.md)     | Permission-aware evidence corpus  | Accepted                  |
| [0012](0012-public-portfolio-beta-boundary.md)       | Portfolio-beta scope and controls | Accepted                  |
| [0013](0013-better-auth-session-provider.md)         | Better Auth session provider      | Accepted                  |
| [0014](0014-s3-compatible-private-upload-storage.md) | Private CSV object storage        | Accepted                  |

Provider selection remains deferred where no current packet uses a provider. ADR
0014 is the first hosted object-storage selection and preserves the port defined
in ADR 0006.
