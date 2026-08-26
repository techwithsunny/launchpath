import { NextRequest, NextResponse } from 'next/server';

import { readAuthConfiguration } from '@/adapters/auth/configuration';
import { readS3PrivateUploadConfiguration } from '@/adapters/storage/s3-private-upload-configuration';
import { S3CompatiblePrivateObjectStorage } from '@/adapters/storage/s3-private-object-storage';
import { createDatabaseClient } from '@/db/client';
import { PostgresPrivateUploadRepository } from '@/db/repositories/private-upload-repository';
import { PrivateUploadService } from '@/modules/data-migration/private-upload-service';
import { writeOperationalLog } from '@/modules/observability/logger';
import {
  attachCorrelationId,
  requestCorrelationId,
} from '@/modules/observability/request-context';
import { traceOperation } from '@/modules/observability/trace';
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
        { status: 401 },
      ),
      requestId,
    );
  const authentication = readAuthConfiguration();
  const storage = readS3PrivateUploadConfiguration();
  if (authentication === null || storage === null)
    return attachCorrelationId(
      NextResponse.json(
        { error: 'Private upload cleanup is not configured.' },
        { status: 503 },
      ),
      requestId,
    );

  const client = createDatabaseClient(authentication.databaseUrl);
  try {
    const service = new PrivateUploadService(
      new PostgresPrivateUploadRepository(client.db),
      new S3CompatiblePrivateObjectStorage(storage),
      storage.csvLimits,
    );
    const result = await traceOperation({
      name: 'private-upload.cleanup',
      correlationId: requestId,
      component: 'worker',
      metric: 'background_job_duration_ms',
      run: () => service.cleanupExpired(new Date()),
    });
    const needsAttention = result.retryRequired > 0 || result.backlogRemaining;
    if (needsAttention)
      writeOperationalLog({
        level: 'warn',
        event: 'private-upload.cleanup.attention',
        occurredAt: new Date().toISOString(),
        correlationId: requestId,
        component: 'worker',
        outcome: 'failure',
        errorCode: result.backlogRemaining
          ? 'cleanup_backlog_remaining'
          : 'cleanup_retry_required',
      });
    return attachCorrelationId(
      NextResponse.json(
        {
          status: needsAttention ? 'attention-required' : 'complete',
          ...result,
        },
        {
          status: needsAttention ? 503 : 200,
          headers: { 'cache-control': 'no-store' },
        },
      ),
      requestId,
    );
  } catch {
    return attachCorrelationId(
      NextResponse.json(
        { error: 'Private upload cleanup is temporarily unavailable.' },
        { status: 503 },
      ),
      requestId,
    );
  } finally {
    await client.close();
  }
}
