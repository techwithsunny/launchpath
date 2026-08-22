import { eq } from 'drizzle-orm';

import { deterministicId } from '../../domain/determinism';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { juniperReconciliationSeed } from '../../fixtures/juniper-reconciliation';
import { juniperValidationSeed } from '../../fixtures/juniper-validation';
import type { LaunchPathDatabase } from '../client';
import {
  migrationPreviewDecisions,
  migrationPreviews,
  seedVersions,
} from '../schema';
import type { SeedResult } from './juniper-metrics';

export const JUNIPER_RECONCILIATION_SEED_ID =
  'launchpath.public.juniper-metrics.reconciliation';
export const JUNIPER_RECONCILIATION_SEED_VERSION = 1;
export const JUNIPER_RECONCILIATION_SEED_CHECKSUM =
  'sha256:078a1d64002fedf895f3642137dc1ff8ca04623f30ff2e6fb7785551dcdd0338';
const appliedAt = new Date('2026-08-23T10:00:00.000Z');

export async function seedJuniperReconciliation(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_RECONCILIATION_SEED_ID))
      .limit(1);
    if (existing) {
      if (
        existing.version !== 1 ||
        existing.checksum !== JUNIPER_RECONCILIATION_SEED_CHECKSUM
      )
        throw new Error(
          'The Juniper reconciliation seed has an unexpected checksum.',
        );
      return {
        id: JUNIPER_RECONCILIATION_SEED_ID,
        version: 1,
        status: 'current',
      };
    }
    const workspaceId = juniperMetricsSeed.workspace.id;
    const projectId = juniperMetricsSeed.project.id;
    const preview = juniperReconciliationSeed.preview;
    await transaction.insert(migrationPreviews).values({
      id: preview.previewId,
      workspaceId,
      projectId,
      validationRunId: juniperValidationSeed.run.id,
      sourceChecksum: preview.sourceChecksum,
      targetSchemaVersion: preview.targetSchemaVersion,
      mappingSetVersion: preview.mappingSetVersion,
      validatorVersion: preview.validatorVersion,
      inputRows: preview.counts.inputRows,
      acceptedRows: preview.counts.acceptedRows,
      rejectedRows: preview.counts.rejectedRows,
      skippedRows: preview.counts.skippedRows,
      duplicateRows: preview.counts.duplicateRows ?? 0,
      warningRows: preview.counts.warningRows ?? 0,
      exceptions: preview.exceptions,
      createdAt: appliedAt,
    });
    await transaction.insert(migrationPreviewDecisions).values({
      id: deterministicId<'preview-decision'>(
        'preview-decision',
        `${preview.previewId} approved`,
      ),
      workspaceId,
      projectId,
      previewId: preview.previewId,
      outcome: 'approved',
      actorRole: juniperReconciliationSeed.decision.actorRole,
      statement: juniperReconciliationSeed.decision.statement,
      decidedAt: appliedAt,
      evidence: preview,
      createdAt: appliedAt,
    });
    await transaction.insert(seedVersions).values({
      id: JUNIPER_RECONCILIATION_SEED_ID,
      version: 1,
      checksum: JUNIPER_RECONCILIATION_SEED_CHECKSUM,
      appliedAt,
    });
    return {
      id: JUNIPER_RECONCILIATION_SEED_ID,
      version: 1,
      status: 'applied',
    };
  });
}
