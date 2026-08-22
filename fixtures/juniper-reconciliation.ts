import { deterministicId } from '../domain/determinism';
import type { MigrationPreviewEvidence } from '../domain/reconciliation';
import { juniperDataMigrationSeed } from './juniper-data-migration';
import { juniperValidationSeed } from './juniper-validation';

export const juniperReconciliationSeed = {
  projectId: juniperValidationSeed.projectId,
  preview: {
    previewId: deterministicId<'migration-preview'>(
      'migration-preview',
      'Juniper organisation preview v2',
    ),
    sourceChecksum: juniperDataMigrationSeed.files[0]!.checksum,
    targetSchemaVersion: 1,
    mappingSetVersion: 2,
    validatorVersion: 1,
    counts: {
      inputRows: 3,
      acceptedRows: 2,
      rejectedRows: 1,
      skippedRows: 0,
      duplicateRows: 1,
      warningRows: 1,
    },
    exceptions: [
      {
        rows: 1,
        reason:
          'ORG-003 uses a duplicate synthetic domain; rejected under the approved unique-domain rule.',
        approved: true,
      },
    ],
  } satisfies MigrationPreviewEvidence,
  decision: {
    outcome: 'approved' as const,
    decidedAt: '2026-08-23T10:00:00.000Z',
    actorRole: 'implementation-lead',
    statement:
      'Approve this simulated migration preview only; no external production system is connected.',
  },
  blocker: {
    title: 'Duplicate organisation domain',
    priorMappingVersion: 1,
    resolvedMappingVersion: 2,
    resolution:
      'Normalise domains to lower case, reject duplicate synthetic domain keys, and retain the rejected row as evidence.',
  },
} as const;
