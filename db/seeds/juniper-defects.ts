import { eq } from 'drizzle-orm';

import { juniperDefectSeed } from '../../fixtures/juniper-defects';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import type { LaunchPathDatabase } from '../client';
import {
  defectRetestEvents,
  defects,
  knownIssueExceptions,
  seedVersions,
} from '../schema';
import type { SeedResult } from './juniper-metrics';

export const JUNIPER_DEFECT_SEED_ID =
  'launchpath.public.juniper-metrics.defects';
export const JUNIPER_DEFECT_SEED_CHECKSUM =
  'sha256:753e0219724b54b7d52ae2b8ad02fd31da2e2381b91202d87809c261452fdd76';
const appliedAt = new Date('2026-08-23T15:30:00.000Z');

export async function seedJuniperDefects(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_DEFECT_SEED_ID))
      .limit(1);
    if (existing) {
      if (
        existing.version !== 1 ||
        existing.checksum !== JUNIPER_DEFECT_SEED_CHECKSUM
      )
        throw new Error('The Juniper defect seed has an unexpected checksum.');
      return { id: JUNIPER_DEFECT_SEED_ID, version: 1, status: 'current' };
    }
    const workspaceId = juniperMetricsSeed.workspace.id;
    const projectId = juniperMetricsSeed.project.id;
    await transaction.insert(defects).values(
      juniperDefectSeed.defects.map((defect) => ({
        id: defect.id,
        workspaceId,
        projectId,
        title: defect.title,
        severity: defect.severity,
        state: defect.state,
        owner: defect.owner,
        fixTarget: defect.fixTarget,
        evidence: defect.evidence,
        resolution: defect.resolution,
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(defectRetestEvents).values(
      juniperDefectSeed.defects.flatMap((defect) =>
        defect.retests.map((retest) => ({
          ...retest,
          workspaceId,
          projectId,
          defectId: defect.id,
          recordedAt: new Date(retest.recordedAt),
          createdAt: appliedAt,
        })),
      ),
    );
    await transaction.insert(knownIssueExceptions).values(
      juniperDefectSeed.defects.flatMap((defect) =>
        defect.exception
          ? [
              {
                id: defect.exception.id,
                workspaceId,
                projectId,
                defectId: defect.id,
                reason: defect.exception.reason,
                approvedByRole: defect.exception.approvedByRole,
                approvedAt: new Date(defect.exception.approvedAt),
                createdAt: appliedAt,
              },
            ]
          : [],
      ),
    );
    await transaction.insert(seedVersions).values({
      id: JUNIPER_DEFECT_SEED_ID,
      version: 1,
      checksum: JUNIPER_DEFECT_SEED_CHECKSUM,
      appliedAt,
    });
    return { id: JUNIPER_DEFECT_SEED_ID, version: 1, status: 'applied' };
  });
}
