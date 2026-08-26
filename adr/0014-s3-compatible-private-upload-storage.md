# ADR 0014: S3-compatible private storage for bounded CSV uploads

- Status: Accepted
- Date: 2026-08-26
- Packet: WP-10.1

## Context

Authenticated private projects need a five-megabyte CSV intake path. Sending
that body through the application runtime would make hosting request limits part
of the product contract. The specification requires S3-compatible hosted
storage, while the domain and application must own the storage interface and
must not persist provider credentials, object URLs, or raw rows.

Official provider material reviewed for this decision:

- [AWS SDK for JavaScript v3 S3 presigner](https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/Package/-aws-sdk-s3-request-presigner/)
- [AWS JavaScript v3 S3 presigned upload example](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/javascript_s3_code_examples.html)
- [S3 uploads with presigned URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html)
- [SSE-S3 request headers and encryption behavior](https://docs.aws.amazon.com/AmazonS3/latest/userguide/specifying-s3-encryption.html)
- [SSE-S3 AES-256 controls and bucket-policy example](https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingServerSideEncryption.html)
- [S3 Lifecycle object management](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html)
- [S3 object deletion and Lifecycle notifications](https://docs.aws.amazon.com/AmazonS3/latest/userguide/DeletingObjects.html)

## Decision

Use `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner` 3.1113.0 against a
dedicated private Amazon S3 bucket in `us-east-1`. The server adapter also
accepts an explicit endpoint and path-style option for a verified S3-compatible
provider or local emulator. Production compatibility requires presigned SigV4
PUT, conditional `If-None-Match`, SSE-S3 `AES256`, GetObject encryption
metadata, idempotent DeleteObject, private bucket policy, and Lifecycle
expiration; an endpoint missing any of those controls is not acceptable.

The bucket must have Block Public Access enabled, object ownership enforced,
versioning and Object Lock disabled, default SSE-S3 enabled, and a policy that
denies non-TLS or non-`AES256` writes. Its narrowly scoped application identity
may only put, get, and delete objects plus call bucket-level ListBucket for the
HeadBucket readiness probe in this dedicated bucket. Browser CORS allows `PUT`
only from the deployed application origins and permits `Content-Type`,
`If-None-Match`, and `x-amz-server-side-encryption`. Credentials remain
server-only environment values.

The application validates the claim and policy, creates an atomic database
reservation with the exact grant expiry, and returns one five-minute presigned
PUT URL. The signature binds the cryptographically random opaque key, exact
`Content-Length`, CSV content type, `If-None-Match: *`, and
`x-amz-server-side-encryption: AES256`. The browser may use that URL once and
then calls the authenticated same-origin completion route. LaunchPath
re-resolves session, active membership, role, workspace, and private project,
then re-reads the private object through the server adapter. It validates
encryption metadata, length, MIME, signature, UTF-8, rows, columns, and cell
bounds before atomically finalizing metadata and redacted audit evidence. One
durable, workspace/project/upload-scoped validation lease fences completion
requests: only its holder may read and parse the object, a second concurrent
request receives a retryable pending result, and an abandoned two-minute lease
can be recovered. The adapter aborts the bounded S3 validation read after one
minute so its I/O budget remains below the lease; the five-megabyte parser is
synchronous and bounded. Finalization verifies the claim and terminal paths
clear it.

LaunchPath will not create a new reservation or issue a PUT grant until a safe
identifier for the retained hosted-control review is configured. Losing that
identifier pauses new intake but does not disable completion of an existing
grant, deletion, or cleanup, so an environment change cannot strand objects.

Presigned URLs necessarily cross the browser trust boundary and authorize PUT
until their short expiry. `If-None-Match` prevents replacement while the object
exists; it is not claimed as a provider-enforced one-time token. The URL is
never persisted, rendered later, included in audit metadata, or logged. The
application does not expose a GetObject URL or raw-file download route.

## Retention and cleanup

Each reservation has a maximum 24-hour logical expiry. The dedicated bucket has
an automatic one-day Lifecycle expiration rule. AWS documents Lifecycle
expiration as queuing eligible objects for asynchronous removal, not an exact
deletion timestamp, so LaunchPath also owns lifecycle evidence and deletion:

- user deletion attempts DeleteObject immediately, revokes application access,
  retains the opaque key and typed cleanup outcome until the grant expires, then
  repeats DeleteObject before producing the redacted tombstone;
- a CRON-secret-protected daily job drains up to 1,000 expired, deferred, and
  failed cleanup records and returns 503 plus backlog evidence when work
  remains;
- all hosted reservations share an atomic, durable rolling 24-hour cap. Its
  default and hard maximum are 800, leaving at least 200 cleanup slots for
  retries inside the 1,000-record bounded drain;
- validation or finalization failure compensates by deleting the object;
- the database retains only scope, upload ID, checksum when known, byte/shape
  counts, lifecycle timestamps/outcome, and append-only redacted audit evidence.

On the current Vercel Hobby schedule, application cleanup can trail the logical
expiry by roughly 25 hours. S3 Lifecycle is an independent automatic backstop
and can also execute asynchronously. Neither timing is described as immediate.
The fictional-data-only declaration is mandatory while this residual window
exists.

## Partial failures

- PUT succeeds but completion is never called: the pending reservation becomes
  eligible for application cleanup and the bucket Lifecycle backstop.
- Object exists but validation or database finalization fails: attempt immediate
  deletion and retain redacted retry evidence.
- Deletion fails: record `cleanup-failed`; retain the opaque key only until the
  next retry succeeds.
- Deletion succeeds before the signed PUT expires: retain the key and original
  cleanup outcome, then re-delete at or after grant expiry before tombstoning.
- A deletion or final database update fails: the next idempotent retry preserves
  the original typed outcome and completes the post-grant tombstone.
- A late completion arrives during cleanup: continue the recorded cleanup
  outcome instead of resurrecting the upload.
- A malicious replay after immediate deletion remains possible until the
  five-minute signature expires, so LaunchPath deliberately retains tracking
  metadata and performs the final deletion only after that time. Bucket
  Lifecycle remains an independent backstop rather than the primary fix.

## Consequences

- Hosted storage now matches the S3-compatible requirement without leaking AWS
  SDK types beyond `adapters/`.
- Exact-size direct PUT preserves the five-megabyte product limit and avoids
  application body-size coupling.
- Provider setup must be verified separately from application deployment:
  credentials and an endpoint string do not prove bucket privacy, CORS,
  encryption policy, or Lifecycle configuration.
- Readiness is degraded when storage merely parses from environment values. It
  becomes healthy only when a retained external control-review identifier is
  configured and a live HeadBucket probe succeeds; the identifier alone is not
  represented as proof.
- Configured authenticated upload/delete accessibility is a required hosted
  deployment smoke exercise, not evidence produced by the repository test run.
- Public canonical and anonymous sandbox routes remain upload-free.
