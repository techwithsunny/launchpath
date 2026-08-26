import { constants } from 'node:fs';
import { access } from 'node:fs/promises';

import { createDatabaseClient } from '../../db/client';
import type { ComponentHealth } from '../../domain/observability';
import { readS3PrivateUploadConfiguration } from '../storage/s3-private-upload-configuration';
import { S3CompatiblePrivateObjectStorage } from '../storage/s3-private-object-storage';

type Check = () => Promise<ComponentHealth>;

async function timedCheck(
  component: ComponentHealth['component'],
  required: boolean,
  run: () => Promise<string>,
): Promise<ComponentHealth> {
  const started = performance.now();
  try {
    return {
      component,
      required,
      state: 'ok',
      latencyMs: performance.now() - started,
      code: await run(),
    };
  } catch {
    return {
      component,
      required,
      state: 'failed',
      latencyMs: performance.now() - started,
      code: `${component}_unavailable`,
    };
  }
}

function disabled(component: ComponentHealth['component']): ComponentHealth {
  return {
    component,
    required: false,
    state: 'disabled',
    latencyMs: 0,
    code: `${component}_not_configured`,
  };
}

export function createRuntimeHealthChecks(
  environment: NodeJS.ProcessEnv = process.env,
): readonly Check[] {
  const database = environment.DATABASE_URL;
  const storageRoot = environment.OBJECT_STORAGE_ROOT;
  const privateStorage = readS3PrivateUploadConfiguration(environment);
  const workerUrl = environment.WORKER_HEALTH_URL;
  return [
    async () => ({
      component: 'application',
      required: true,
      state: 'ok',
      latencyMs: 0,
      code: 'application_running',
    }),
    database
      ? () =>
          timedCheck('database', true, async () => {
            const client = createDatabaseClient(database);
            try {
              await client.sql`select 1`;
              return 'database_reachable';
            } finally {
              await client.close();
            }
          })
      : async () => disabled('database'),
    privateStorage
      ? privateStorage.controlEvidenceId === undefined
        ? async () => ({
            component: 'storage',
            required: true,
            state: 'degraded',
            latencyMs: 0,
            code: 'private_storage_controls_unverified',
          })
        : () =>
            timedCheck('storage', true, () =>
              new S3CompatiblePrivateObjectStorage(
                privateStorage,
              ).verifyReachable(),
            )
      : storageRoot
        ? () =>
            timedCheck('storage', true, async () => {
              await access(storageRoot, constants.R_OK | constants.W_OK);
              return 'storage_reachable';
            })
        : async () => disabled('storage'),
    workerUrl
      ? () =>
          timedCheck('worker', true, async () => {
            const response = await fetch(workerUrl, {
              signal: AbortSignal.timeout(2_000),
              headers: { accept: 'application/json' },
            });
            if (!response.ok) throw new Error('worker_unavailable');
            return 'worker_reachable';
          })
      : async () => disabled('worker'),
  ];
}
