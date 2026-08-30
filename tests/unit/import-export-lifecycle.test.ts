import { describe, expect, it, vi } from 'vitest';

import { entityId, workspaceId } from '../../domain/contracts';
import {
  buildInterimExportCsv,
  INTERIM_EXPORT_BYTE_LIMIT,
  INTERIM_EXPORT_RECORD_LIMIT,
  isBalancedApprovedReconciliation,
  isOpaqueDownloadReference,
  isOpaqueExportObjectKey,
  neutralizeSpreadsheetFormula,
  safeInterimExportFilename,
  simulatedImportResult,
} from '../../domain/import-export-lifecycle';
import { PrivateImportExportService } from '../../modules/data-migration/private-import-export-service';
import type { PrivateImportExportRepository } from '../../modules/data-migration/private-import-export-repository';
import type { ExpiringObjectStorage } from '../../modules/data-migration/object-storage';

describe('WP-10.5 deterministic import and interim export policy', () => {
  it.each(['=1+1', '+SUM(A1:A2)', '-2+3', '@IMPORT', '\t=1+1', '\r@cmd'])(
    'neutralizes spreadsheet formula prefix %j',
    (value) => {
      const neutralized = neutralizeSpreadsheetFormula(value);
      expect(neutralized.startsWith("'")).toBe(true);
      expect(neutralized).toBe(`'${value}`);
    },
  );

  it.each(['synthetic', '1-2', 'support@example.invalid', "'=safe"])(
    'leaves benign cell %j unchanged',
    (value) => expect(neutralizeSpreadsheetFormula(value)).toBe(value),
  );

  it('builds a bounded allowlisted fictional evidence artifact', () => {
    const artifact = buildInterimExportCsv({
      kind: 'data-evidence',
      generatedAt: new Date('2026-08-30T16:00:00.000Z'),
      projectSlug: 'fictional-atlas',
      projectVersion: 4,
      columns: ['outcome', 'note'],
      rows: [{ outcome: 'completed', note: '=unsafe' }],
    });
    const text = new TextDecoder().decode(artifact.bytes);
    expect(text).toContain(
      'FICTIONAL DATA ONLY — FOR IMPLEMENTATION PLANNING.',
    );
    expect(text).toContain('not an M11 implementation handover brief');
    expect(text).toContain("completed,'=unsafe");
    expect(text).toContain('project_slug,fictional-atlas');
    expect(text).toContain('project_version,4');
    expect(artifact.recordCount).toBe(1);
    expect(artifact.bytes.byteLength).toBeLessThanOrEqual(
      INTERIM_EXPORT_BYTE_LIMIT,
    );
    expect(artifact.filename).toBe(
      'launchpath-fictional-data-evidence-20260830T160000Z.csv',
    );
  });

  it('rejects non-allowlisted fields and fixed record or byte overages', () => {
    expect(() =>
      buildInterimExportCsv({
        kind: 'data-evidence',
        generatedAt: new Date('2026-08-30T16:00:00.000Z'),
        projectSlug: 'fictional-atlas',
        projectVersion: 1,
        columns: ['outcome'],
        rows: [{ outcome: 'completed', hidden_db_id: 'private-record' }],
      }),
    ).toThrow('non-allowlisted');
    expect(() =>
      buildInterimExportCsv({
        kind: 'data-evidence',
        generatedAt: new Date('2026-08-30T16:00:00.000Z'),
        projectSlug: 'fictional-atlas',
        projectVersion: 1,
        columns: ['outcome'],
        rows: Array.from({ length: INTERIM_EXPORT_RECORD_LIMIT + 1 }, () => ({
          outcome: 'completed',
        })),
      }),
    ).toThrow('fixed allowlist bounds');
    expect(() =>
      buildInterimExportCsv({
        kind: 'data-evidence',
        generatedAt: new Date('2026-08-30T16:00:00.000Z'),
        projectSlug: 'fictional-atlas',
        projectVersion: 1,
        columns: ['note'],
        rows: [{ note: 'x'.repeat(INTERIM_EXPORT_BYTE_LIMIT) }],
      }),
    ).toThrow('fixed byte limit');
  });

  it('accepts only balanced clear evidence and returns a pinned result', () => {
    expect(
      isBalancedApprovedReconciliation({
        inputRows: 4,
        acceptedRows: 3,
        rejectedRows: 0,
        skippedRows: 1,
        blockingIssueRows: 0,
      }),
    ).toBe(true);
    expect(
      simulatedImportResult({
        inputRows: 4,
        acceptedRows: 3,
        rejectedRows: 0,
        skippedRows: 1,
        blockingIssueRows: 0,
      }),
    ).toEqual({
      outcome: 'completed',
      simulatedRows: 3,
      skippedRows: 1,
      policyVersion: 1,
      resultVersion: 1,
    });
    expect(
      isBalancedApprovedReconciliation({
        inputRows: 4,
        acceptedRows: 3,
        rejectedRows: 1,
        skippedRows: 0,
        blockingIssueRows: 1,
      }),
    ).toBe(false);
  });

  it('uses fixed safe filenames and separate opaque object/reference namespaces', () => {
    expect(
      safeInterimExportFilename(
        'integration-evidence',
        new Date('2026-08-30T16:01:02.000Z'),
      ),
    ).toBe('launchpath-fictional-integration-evidence-20260830T160102Z.csv');
    expect(isOpaqueExportObjectKey(`exp_${'a'.repeat(32)}`)).toBe(true);
    expect(isOpaqueExportObjectKey(`upl_${'a'.repeat(32)}`)).toBe(false);
    expect(isOpaqueDownloadReference(`dl_${'a'.repeat(43)}`)).toBe(true);
    expect(isOpaqueDownloadReference('private-database-id')).toBe(false);
  });
});

describe('WP-10.5 export storage compensation', () => {
  it('reserves durable rate capacity before writing any object', async () => {
    const reserveExport = vi
      .fn()
      .mockResolvedValue({ ok: false, reason: 'rate-limit' });
    const repository = {
      loadExportSource: vi.fn().mockResolvedValue({
        projectSlug: 'fictional-atlas',
        projectVersion: 2,
        columns: ['outcome'],
        rows: [{ outcome: 'completed' }],
        sourceSnapshot: {
          kind: 'data-evidence',
          projectVersion: 2,
          evidence: [],
        },
        sourceDigest: `sha256:${'a'.repeat(64)}`,
      }),
      reserveExport,
    } as unknown as PrivateImportExportRepository;
    const storage = {
      put: vi.fn().mockResolvedValue({}),
      delete: vi.fn().mockResolvedValue(undefined),
    } as unknown as ExpiringObjectStorage;
    const service = new PrivateImportExportService(
      repository,
      storage,
      () => new Date('2026-08-30T16:00:00.000Z'),
    );
    await expect(
      service.createExport({
        workspaceId: workspaceId('workspace-fictional'),
        projectId: entityId<'implementation-project'>('project-fictional'),
        actorUserId: entityId<'user'>('user-fictional'),
        kind: 'data-evidence',
      }),
    ).resolves.toEqual({ ok: false, reason: 'rate-limit' });
    expect(storage.put).not.toHaveBeenCalled();
    expect(storage.delete).not.toHaveBeenCalled();
    const reservation = reserveExport.mock.calls[0]?.[0];
    expect(reservation.downloadReference).toMatch(/^dl_[A-Za-z0-9_-]{43}$/u);
    expect(JSON.stringify(reservation)).not.toContain('private-database-id');
  });

  it('keeps an uncertain failed put durably tracked for cleanup retry', async () => {
    const repository = {
      loadExportSource: vi.fn().mockResolvedValue({
        projectSlug: 'fictional-atlas',
        projectVersion: 2,
        columns: ['outcome'],
        rows: [{ outcome: 'completed' }],
        sourceSnapshot: {
          kind: 'data-evidence',
          projectVersion: 2,
          evidence: [],
        },
        sourceDigest: `sha256:${'a'.repeat(64)}`,
      }),
      reserveExport: vi.fn().mockResolvedValue({ ok: true }),
      finalizeExport: vi.fn(),
      completeCleanup: vi.fn(),
      recordCleanupFailure: vi.fn().mockResolvedValue(undefined),
    } as unknown as PrivateImportExportRepository;
    const storage = {
      put: vi.fn().mockRejectedValue(new Error('uncertain put')),
      delete: vi.fn().mockRejectedValue(new Error('cleanup unavailable')),
    } as unknown as ExpiringObjectStorage;
    const service = new PrivateImportExportService(
      repository,
      storage,
      () => new Date('2026-08-30T16:00:00.000Z'),
    );
    await expect(
      service.createExport({
        workspaceId: workspaceId('workspace-fictional'),
        projectId: entityId<'implementation-project'>('project-fictional'),
        actorUserId: entityId<'user'>('user-fictional'),
        kind: 'data-evidence',
      }),
    ).resolves.toEqual({ ok: false, reason: 'cleanup-failed' });
    expect(repository.recordCleanupFailure).toHaveBeenCalledOnce();
    expect(repository.finalizeExport).not.toHaveBeenCalled();
  });

  it('retries a tracked cleanup failure idempotently', async () => {
    const repository = {
      listCleanupCandidates: vi.fn().mockResolvedValue([
        {
          id: entityId<'interim-export'>('export-fictional'),
          workspaceId: workspaceId('workspace-fictional'),
          projectId: entityId<'implementation-project'>('project-fictional'),
          storageKey: `exp_${'a'.repeat(32)}`,
          status: 'cleanup-failed',
          version: 2,
        },
      ]),
      completeCleanup: vi.fn().mockResolvedValue(undefined),
      recordCleanupFailure: vi.fn(),
    } as unknown as PrivateImportExportRepository;
    const storage = {
      delete: vi.fn().mockResolvedValue(undefined),
    } as unknown as ExpiringObjectStorage;
    const service = new PrivateImportExportService(repository, storage);
    await expect(
      service.cleanupExpired(new Date('2026-08-30T16:30:00.000Z')),
    ).resolves.toMatchObject({ processed: 1, completed: 1, failed: 0 });
    expect(repository.completeCleanup).toHaveBeenCalledOnce();
    expect(repository.recordCleanupFailure).not.toHaveBeenCalled();
  });
});
