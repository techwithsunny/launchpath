import { NextResponse } from 'next/server';
import { z } from 'zod';

import { readS3PrivateUploadConfiguration } from '@/adapters/storage/s3-private-upload-configuration';
import { S3CompatiblePrivateObjectStorage } from '@/adapters/storage/s3-private-object-storage';
import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { PostgresPrivateUploadRepository } from '@/db/repositories/private-upload-repository';
import { correlationId, entityId, isoTimestamp } from '@/domain/contracts';
import { validateCsvUploadClaim } from '@/domain/csv-upload';
import { deterministicId } from '@/domain/determinism';
import { isOpaqueUploadKey, uploadExpiryAt } from '@/domain/private-csv-upload';
import { PRIVATE_UPLOAD_GRANT_SECONDS } from '@/domain/private-csv-upload';
import {
  privateUploadError,
  reservationFailureError,
  type PrivateUploadError,
} from '@/modules/data-migration/private-upload-http';
import { PrivateUploadService } from '@/modules/data-migration/private-upload-service';
import { isTrustedMutationRequest } from '@/modules/security/request-guard';

export const dynamic = 'force-dynamic';

const scopeSchema = z.object({
  workspaceSlug: z.string().min(1).max(80),
  projectSlug: z.string().min(1).max(80),
  storageKey: z.string().min(1).max(160),
});

const requestSchema = z.discriminatedUnion('action', [
  scopeSchema.extend({
    action: z.literal('reserve'),
    expectedProjectVersion: z.number().int().positive(),
    filename: z.string().min(1).max(255),
    mimeType: z.enum(['text/csv', 'application/csv']),
    byteSize: z.number().int().positive(),
    syntheticDataDeclared: z.literal(true),
    processingAuthorityDeclared: z.literal(true),
  }),
  scopeSchema.extend({
    action: z.literal('complete'),
    uploadId: z.string().min(1).max(160),
  }),
]);

function errorResponse(error: PrivateUploadError) {
  return NextResponse.json(
    { code: error.code, error: error.error },
    {
      status: error.status,
      headers: {
        'cache-control': 'no-store',
        ...(error.retryAfterSeconds === undefined
          ? {}
          : { 'retry-after': String(error.retryAfterSeconds) }),
      },
    },
  );
}

export async function POST(request: Request) {
  const storageConfiguration = readS3PrivateUploadConfiguration();
  if (storageConfiguration === null)
    return errorResponse(privateUploadError('storage-unconfigured'));
  if (
    !isTrustedMutationRequest({
      method: request.method,
      requestOrigin: new URL(request.url).origin,
      origin: request.headers.get('origin'),
      secFetchSite: request.headers.get('sec-fetch-site'),
    })
  )
    return errorResponse(privateUploadError('upload-forbidden'));

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(privateUploadError('invalid-request'));
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success || !isOpaqueUploadKey(parsed.data.storageKey))
    return errorResponse(privateUploadError('invalid-request'));

  const runtime = await openAuthorizedWorkspace(
    parsed.data.workspaceSlug,
    'data:upload',
  );
  if (runtime.state !== 'authenticated') {
    if (runtime.state === 'anonymous')
      return errorResponse(privateUploadError('authentication-required'));
    if (runtime.state === 'forbidden')
      return errorResponse(privateUploadError('upload-forbidden'));
    return errorResponse(privateUploadError('service-unavailable'));
  }
  try {
    const projects = new PostgresPrivateProjectRepository(runtime.database);
    const project = await projects.findBySlug(
      runtime.workspace.id,
      parsed.data.projectSlug,
    );
    if (project === null)
      return errorResponse(privateUploadError('project-not-found'));

    const repository = new PostgresPrivateUploadRepository(runtime.database);
    if (
      parsed.data.action === 'reserve' &&
      storageConfiguration.controlEvidenceId === undefined
    )
      return errorResponse(privateUploadError('hosted-controls-unverified'));
    const storage = new S3CompatiblePrivateObjectStorage(storageConfiguration);
    if (parsed.data.action === 'complete') {
      const expectedUploadId = deterministicId<'data-upload'>(
        'data-upload',
        parsed.data.storageKey,
      );
      if (parsed.data.uploadId !== expectedUploadId)
        return errorResponse(privateUploadError('project-not-found'));
      const service = new PrivateUploadService(
        repository,
        storage,
        storageConfiguration.csvLimits,
      );
      const result = await service.completeDirectUpload(
        {
          uploadId: entityId<'data-upload'>(parsed.data.uploadId),
          workspaceId: runtime.workspace.id,
          projectId: project.id,
          storageKey: parsed.data.storageKey,
        },
        new Date(),
      );
      if (result === 'unavailable')
        return errorResponse(privateUploadError('project-not-found'));
      if (result === 'pending')
        return errorResponse(privateUploadError('upload-not-ready'));
      if (result === 'removed')
        return errorResponse(privateUploadError('upload-removed'));
      return NextResponse.json(
        { status: result },
        { status: 200, headers: { 'cache-control': 'no-store' } },
      );
    }

    if (parsed.data.byteSize > storageConfiguration.csvLimits.maxBytes)
      return errorResponse(privateUploadError('upload-too-large'));

    const claim = validateCsvUploadClaim({
      filename: parsed.data.filename,
      mimeType: parsed.data.mimeType,
      byteSize: parsed.data.byteSize,
      syntheticDataDeclared: parsed.data.syntheticDataDeclared,
      processingAuthorityDeclared: parsed.data.processingAuthorityDeclared,
    });
    if (!claim.ok)
      return errorResponse(privateUploadError('invalid-csv-claim'));
    const now = new Date();
    const occurredAt = isoTimestamp(now.toISOString());
    const grantExpiresAt = isoTimestamp(
      new Date(
        now.getTime() + PRIVATE_UPLOAD_GRANT_SECONDS * 1_000,
      ).toISOString(),
    );
    const uploadId = deterministicId<'data-upload'>(
      'data-upload',
      parsed.data.storageKey,
    );
    const reserved = await repository.reserve({
      uploadId,
      dataSourceId: deterministicId('data-source', parsed.data.storageKey),
      auditEventId: deterministicId('audit-event', `${uploadId}:reserved`),
      correlationId: correlationId(`upload-reserve:${uploadId}`),
      workspaceId: runtime.workspace.id,
      projectId: project.id,
      actorUserId: runtime.user.id,
      expectedProjectVersion: parsed.data.expectedProjectVersion,
      storageKey: parsed.data.storageKey,
      safeFilename: claim.value.safeFilename,
      mimeType: claim.value.mimeType,
      declaredBytes: claim.value.byteSize,
      syntheticDataDeclared: true,
      processingAuthorityDeclared: true,
      expiresAt: isoTimestamp(
        uploadExpiryAt(
          now,
          storageConfiguration.csvLimits.retentionHours,
        ).toISOString(),
      ),
      grantExpiresAt,
      occurredAt,
      csvLimits: storageConfiguration.csvLimits,
      abuseLimits: storageConfiguration.abuseLimits,
    });
    if (!reserved.ok)
      return errorResponse(reservationFailureError(reserved.reason));
    let grant;
    try {
      grant = await storage.issue({
        key: parsed.data.storageKey,
        contentType: claim.value.mimeType,
        byteSize: claim.value.byteSize,
        issuedAt: occurredAt,
        validForSeconds: PRIVATE_UPLOAD_GRANT_SECONDS,
      });
    } catch (error) {
      const service = new PrivateUploadService(
        repository,
        storage,
        storageConfiguration.csvLimits,
      );
      await service.compensateReservation(
        reserved.reservation.upload,
        runtime.user.id,
        new Date(),
      );
      throw error;
    }
    return NextResponse.json(
      {
        uploadId: reserved.reservation.upload.id,
        uploadUrl: grant.uploadUrl,
        requiredHeaders: grant.requiredHeaders,
        validUntil: grant.validUntil,
      },
      { status: 201, headers: { 'cache-control': 'no-store' } },
    );
  } catch {
    return errorResponse(privateUploadError('service-unavailable'));
  } finally {
    await runtime.close();
  }
}
