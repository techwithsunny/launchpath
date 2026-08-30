import { createHash } from 'node:crypto';

import { NextRequest, NextResponse } from 'next/server';

import { readS3PrivateUploadConfiguration } from '@/adapters/storage/s3-private-upload-configuration';
import { S3CompatiblePrivateObjectStorage } from '@/adapters/storage/s3-private-object-storage';
import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { PostgresPrivateImportExportRepository } from '@/db/repositories/private-import-export-repository';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { INTERIM_EXPORT_BYTE_LIMIT } from '@/domain/import-export-lifecycle';
import { isTrustedMutationRequest } from '@/modules/security/request-guard';

export const dynamic = 'force-dynamic';

const noStoreHeaders = {
  'cache-control': 'private, no-store, max-age=0',
  pragma: 'no-cache',
  'x-content-type-options': 'nosniff',
};

function unavailable(status = 404) {
  return NextResponse.json(
    { error: 'Interim export is unavailable.' },
    { status, headers: noStoreHeaders },
  );
}

export async function POST(
  request: NextRequest,
  context: Readonly<{
    params: Promise<{ workspaceSlug: string; projectSlug: string }>;
  }>,
) {
  if (
    !isTrustedMutationRequest({
      method: request.method,
      requestOrigin: request.nextUrl.origin,
      origin: request.headers.get('origin'),
      secFetchSite: request.headers.get('sec-fetch-site'),
    })
  )
    return unavailable(403);
  const { workspaceSlug, projectSlug } = await context.params;
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return unavailable(400);
  }
  const downloadReference = formData.get('downloadReference');
  if (typeof downloadReference !== 'string' || downloadReference.length > 64)
    return unavailable(400);
  const runtime = await openAuthorizedWorkspace(workspaceSlug, 'data:view');
  if (runtime.state !== 'authenticated') return unavailable(404);
  const configuration = readS3PrivateUploadConfiguration();
  if (configuration === null) {
    await runtime.close();
    return unavailable(503);
  }
  try {
    const project = await new PostgresPrivateProjectRepository(
      runtime.database,
    ).findBySlug(runtime.workspace.id, projectSlug);
    if (project === null) return unavailable();
    const repository = new PostgresPrivateImportExportRepository(
      runtime.database,
    );
    const descriptor = await repository.resolveDownload(
      runtime.workspace.id,
      project.id,
      downloadReference,
      new Date(),
    );
    if (descriptor === null) return unavailable();
    const object = await new S3CompatiblePrivateObjectStorage(
      configuration,
    ).read(descriptor.storageKey, INTERIM_EXPORT_BYTE_LIMIT);
    if (
      object === null ||
      object.byteSize !== descriptor.byteCount ||
      object.contentType !== 'text/csv' ||
      `sha256:${createHash('sha256').update(object.bytes).digest('hex')}` !==
        descriptor.checksum
    )
      return unavailable();
    return new NextResponse(Buffer.from(object.bytes), {
      status: 200,
      headers: {
        ...noStoreHeaders,
        'content-type': 'text/csv; charset=utf-8',
        'content-length': String(object.byteSize),
        'content-disposition': `attachment; filename="${descriptor.safeFilename}"`,
      },
    });
  } catch {
    return unavailable(503);
  } finally {
    await runtime.close();
  }
}
