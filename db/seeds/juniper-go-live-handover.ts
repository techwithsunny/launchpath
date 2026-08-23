import { eq } from 'drizzle-orm';

import { juniperGoLiveRecord } from '../../fixtures/juniper-go-live-handover';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import type { LaunchPathDatabase } from '../client';
import { goLiveRecords, seedVersions } from '../schema';
import type { SeedResult } from './juniper-metrics';

export const JUNIPER_GO_LIVE_SEED_ID =
  'launchpath.public.juniper-metrics.go-live-handover';
export const JUNIPER_GO_LIVE_SEED_CHECKSUM =
  'sha256:cd9b483ce9a64bb3f89cb55a92e525ee6e1abeb7a998ebd5285ba8cfcbcf3985';
const appliedAt = new Date('2026-09-16T09:00:00.000Z');

export async function seedJuniperGoLiveHandover(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_GO_LIVE_SEED_ID))
      .limit(1);
    if (existing) {
      if (
        existing.version !== 1 ||
        existing.checksum !== JUNIPER_GO_LIVE_SEED_CHECKSUM
      )
        throw new Error('The Juniper go-live seed has an unexpected checksum.');
      return { id: JUNIPER_GO_LIVE_SEED_ID, version: 1, status: 'current' };
    }
    await transaction.insert(goLiveRecords).values({
      id: juniperGoLiveRecord.id,
      workspaceId: juniperMetricsSeed.workspace.id,
      projectId: juniperMetricsSeed.project.id,
      readinessCalculationId: juniperGoLiveRecord.readinessCalculationId,
      readinessPolicyVersion: juniperGoLiveRecord.readinessPolicyVersion,
      recommendation: juniperGoLiveRecord.recommendation,
      conditions: juniperGoLiveRecord.conditions,
      decision: juniperGoLiveRecord.decision,
      decisionStatement: juniperGoLiveRecord.decisionStatement,
      decidedAt: new Date(juniperGoLiveRecord.decidedAt),
      actualGoLiveAt: new Date(juniperGoLiveRecord.actualGoLiveAt!),
      rollbackReference: juniperGoLiveRecord.rollbackReference,
      createdAt: appliedAt,
    });
    await transaction.insert(seedVersions).values({
      id: JUNIPER_GO_LIVE_SEED_ID,
      version: 1,
      checksum: JUNIPER_GO_LIVE_SEED_CHECKSUM,
      appliedAt,
    });
    return { id: JUNIPER_GO_LIVE_SEED_ID, version: 1, status: 'applied' };
  });
}
