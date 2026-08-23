import { createHash, randomBytes, randomUUID } from 'node:crypto';
import path from 'node:path';

import { LocalExpiringObjectStorage } from '../storage/local-expiring-object-storage';
import { createDatabaseClient, readDatabaseUrl } from '../../db/client';
import {
  PostgresDemoSandboxRateLimiter,
  PostgresDemoSandboxRepository,
} from '../../db/repositories/demo-sandbox-repository';
import { SandboxService } from '../../modules/sandbox/service';

export function createRuntimeSandboxService() {
  const client = createDatabaseClient(readDatabaseUrl());
  const repository = new PostgresDemoSandboxRepository(client.db);
  return {
    service: new SandboxService(
      repository,
      new PostgresDemoSandboxRateLimiter(client.db),
      new LocalExpiringObjectStorage(
        path.join('/tmp', 'launchpath-demo-sandbox-uploads'),
      ),
      {
        createToken: () => randomBytes(32).toString('base64url'),
        createId: () => `sandbox_${randomUUID()}`,
        digest: (value) => createHash('sha256').update(value).digest('hex'),
      },
    ),
    close: client.close,
  };
}
