import { NextRequest, NextResponse } from 'next/server';

import { readAuthConfiguration } from '@/adapters/auth/configuration';
import { readS3PrivateUploadConfiguration } from '@/adapters/storage/s3-private-upload-configuration';
import { S3CompatiblePrivateObjectStorage } from '@/adapters/storage/s3-private-object-storage';
import { createDatabaseClient } from '@/db/client';
import { PostgresPrivateImportExportRepository } from '@/db/repositories/private-import-export-repository';
import { PrivateImportExportService } from '@/modules/data-migration/private-import-export-service';
import {
  attachCorrelationId,
  requestCorrelationId,
} from '@/modules/observability/request-context';
import { isAuthorizedCron } from '@/modules/security/cron-authorization';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const requestId = requestCorrelationId(request.headers);
  if (
    !isAuthorizedCron(
      request.headers.get('authorization'),
      process.env.CRON_SECRET,
    )
  )
    return attachCorrelationId(
      NextResponse.json(
        { error: 'Scheduled job authorization failed.' },
        { status: 401, headers: { 'cache-control': 'no-store' } },
      ),
      requestId,
    );
  const authentication = readAuthConfiguration();
  const storage = readS3PrivateUploadConfiguration();
  if (authentication === null || storage === null)
    return attachCorrelationId(
      NextResponse.json(
        { error: 'Interim export cleanup is not configured.' },
        { status: 503, headers: { 'cache-control': 'no-store' } },
      ),
      requestId,
    );
  const client = createDatabaseClient(authentication.databaseUrl);
  try {
    const result = await new PrivateImportExportService(
      new PostgresPrivateImportExportRepository(client.db),
      new S3CompatiblePrivateObjectStorage(storage),
    ).cleanupExpired();
    const attention = result.failed > 0 || result.backlogRemaining;
    return attachCorrelationId(
      NextResponse.json(
        { status: attention ? 'attention-required' : 'complete', ...result },
        {
          status: attention ? 503 : 200,
          headers: { 'cache-control': 'no-store' },
        },
      ),
      requestId,
    );
  } catch {
    return attachCorrelationId(
      NextResponse.json(
        { error: 'Interim export cleanup is temporarily unavailable.' },
        { status: 503, headers: { 'cache-control': 'no-store' } },
      ),
      requestId,
    );
  } finally {
    await client.close();
  }
}
