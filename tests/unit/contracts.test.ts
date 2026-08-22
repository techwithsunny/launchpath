import { describe, expect, it } from 'vitest';

import {
  correlationId,
  entityId,
  isoTimestamp,
  optimisticVersion,
  policyVersion,
  workspaceId,
  type VersionedRecord,
} from '../../domain/contracts';

describe('domain contracts', () => {
  it('creates provider-independent workspace-scoped records', () => {
    const record: VersionedRecord<'project'> = {
      id: entityId<'project'>('project_juniper'),
      workspaceId: workspaceId('workspace_demo'),
      createdAt: isoTimestamp('2026-08-22T10:00:00.000Z'),
      updatedAt: isoTimestamp('2026-08-22T10:00:00.000Z'),
      version: optimisticVersion(1),
    };

    expect(record).toEqual({
      id: 'project_juniper',
      workspaceId: 'workspace_demo',
      createdAt: '2026-08-22T10:00:00.000Z',
      updatedAt: '2026-08-22T10:00:00.000Z',
      version: 1,
    });
  });

  it('rejects empty IDs and invalid versions or timestamps', () => {
    expect(() => entityId<'project'>('  ')).toThrow(TypeError);
    expect(() => optimisticVersion(0)).toThrow(TypeError);
    expect(() => isoTimestamp('22 August 2026')).toThrow(TypeError);
  });

  it('requires semantic policy versions and non-empty correlations', () => {
    expect(policyVersion('1.2.3')).toBe('1.2.3');
    expect(correlationId('corr_demo_1')).toBe('corr_demo_1');
    expect(() => policyVersion('v1')).toThrow(TypeError);
  });
});
