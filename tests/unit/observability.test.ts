import { describe, expect, it } from 'vitest';

import {
  acceptCorrelationId,
  buildHealthReport,
  type ComponentHealth,
} from '../../domain/observability';
import { serializeOperationalLog } from '../../modules/observability/logger';
import { OperationalMetrics } from '../../modules/observability/metrics';
import { traceOperation } from '../../modules/observability/trace';
import { createRuntimeHealthChecks } from '../../adapters/observability/runtime-health';

const healthyComponents: readonly ComponentHealth[] = [
  {
    component: 'application',
    state: 'ok',
    required: true,
    latencyMs: 0,
    code: 'application_running',
  },
  {
    component: 'database',
    state: 'ok',
    required: true,
    latencyMs: 8.4,
    code: 'database_reachable',
  },
  {
    component: 'storage',
    state: 'disabled',
    required: false,
    latencyMs: 0,
    code: 'storage_not_configured',
  },
  {
    component: 'worker',
    state: 'disabled',
    required: false,
    latencyMs: 0,
    code: 'worker_not_configured',
  },
];

describe('observability policy', () => {
  it('accepts only bounded safe correlation identifiers', () => {
    expect(acceptCorrelationId('corr_external_123')).toBe('corr_external_123');
    expect(acceptCorrelationId('short')).toBeNull();
    expect(acceptCorrelationId('corr contains content')).toBeNull();
  });

  it('distinguishes required component failures and optional disabled services', () => {
    expect(
      buildHealthReport({
        checkedAt: '2026-08-23T08:00:00.000Z',
        correlationId: 'corr_health_123',
        components: healthyComponents,
      }),
    ).toMatchObject({ status: 'ready' });
    const failed = healthyComponents.map((item) =>
      item.component === 'database'
        ? { ...item, state: 'failed' as const, code: 'database_unavailable' }
        : item,
    );
    expect(
      buildHealthReport({
        checkedAt: '2026-08-23T08:00:00.000Z',
        correlationId: 'corr_health_123',
        components: failed,
      }),
    ).toMatchObject({
      status: 'not-ready',
      components: expect.arrayContaining([
        expect.objectContaining({ component: 'database', state: 'failed' }),
      ]),
    });
  });

  it('reports configured private storage as degraded without external control evidence', async () => {
    const checks = createRuntimeHealthChecks({
      NODE_ENV: 'test',
      AWS_ACCESS_KEY_ID: 'synthetic-access-key',
      AWS_SECRET_ACCESS_KEY: 'synthetic-secret-key',
      S3_UPLOAD_BUCKET: 'launchpath-synthetic-private',
      S3_UPLOAD_REGION: 'us-east-1',
      S3_UPLOAD_LIFECYCLE_DAYS: '1',
    });
    const storage = await checks[2]?.();

    expect(storage).toMatchObject({
      component: 'storage',
      required: true,
      state: 'degraded',
      code: 'private_storage_controls_unverified',
    });
    expect(
      buildHealthReport({
        checkedAt: '2026-08-26T00:00:00.000Z',
        correlationId: 'corr_health_storage_123',
        components: [
          healthyComponents[0]!,
          healthyComponents[1]!,
          storage!,
          healthyComponents[3]!,
        ],
      }),
    ).toMatchObject({ status: 'not-ready' });
  });

  it('serializes only an explicit safe log schema', () => {
    const serialized = serializeOperationalLog({
      level: 'error',
      event: 'sandbox.mutation.failed',
      occurredAt: '2026-08-23T08:00:00.000Z',
      correlationId: 'corr_sandbox_123',
      workspaceId: 'workspace_public_demo',
      projectId: 'project_juniper',
      errorCode: 'database_unavailable',
    });
    expect(JSON.parse(serialized)).toEqual(
      expect.objectContaining({ errorCode: 'database_unavailable' }),
    );
    expect(serialized).not.toContain('requestBody');
    expect(() =>
      serializeOperationalLog({
        level: 'info',
        event: 'unsafe event with contents',
        occurredAt: '2026-08-23T08:00:00.000Z',
        correlationId: 'corr_sandbox_123',
      }),
    ).toThrow();
  });

  it('records finite metrics and emits safe success/failure spans', async () => {
    const metrics = new OperationalMetrics();
    metrics.record({
      name: 'query_latency_ms',
      value: 12,
      recordedAt: '2026-08-23T08:00:00.000Z',
      outcome: 'success',
    });
    expect(metrics.snapshot()).toHaveLength(1);
    expect(() =>
      metrics.record({
        name: 'request_error',
        value: -1,
        recordedAt: '2026-08-23T08:00:00.000Z',
        outcome: 'failure',
      }),
    ).toThrow();
    const logs: string[] = [];
    const moments = [
      new Date('2026-08-23T08:00:00.000Z'),
      new Date('2026-08-23T08:00:00.012Z'),
      new Date('2026-08-23T08:00:00.012Z'),
    ];
    await expect(
      traceOperation({
        name: 'database.transaction',
        correlationId: 'corr_trace_1234',
        component: 'database',
        now: () => moments.shift() ?? new Date('2026-08-23T08:00:00.012Z'),
        sink: (line) => logs.push(line),
        run: async () => 'committed',
      }),
    ).resolves.toBe('committed');
    expect(JSON.parse(logs[0] ?? '{}')).toMatchObject({
      event: 'database.transaction',
      durationMs: 12,
      outcome: 'success',
    });
  });
});
