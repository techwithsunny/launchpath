import { eq } from 'drizzle-orm';

import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import {
  juniperCurrentReadiness,
  juniperPreviousReadiness,
} from '../../fixtures/juniper-readiness';
import type { LaunchPathDatabase } from '../client';
import { readinessCalculations, seedVersions } from '../schema';
import type { SeedResult } from './juniper-metrics';

export const JUNIPER_READINESS_SEED_ID =
  'launchpath.public.juniper-metrics.readiness';
export const JUNIPER_READINESS_SEED_CHECKSUM =
  'sha256:ec405a102634e8cd3b568b02f87ca3da581483b11d87951cd70dce5f39931e0a';
const appliedAt = new Date('2026-08-23T18:05:00.000Z');

export async function seedJuniperReadiness(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_READINESS_SEED_ID))
      .limit(1);
    if (existing) {
      if (
        existing.version !== 1 ||
        existing.checksum !== JUNIPER_READINESS_SEED_CHECKSUM
      )
        throw new Error(
          'The Juniper readiness seed has an unexpected checksum.',
        );
      return { id: JUNIPER_READINESS_SEED_ID, version: 1, status: 'current' };
    }
    const workspaceId = juniperMetricsSeed.workspace.id;
    const projectId = juniperMetricsSeed.project.id;
    await transaction.insert(readinessCalculations).values([
      {
        id: juniperPreviousReadiness.id,
        workspaceId,
        projectId,
        policyVersion: juniperPreviousReadiness.policyVersion,
        previousCalculationId: null,
        inputs: juniperPreviousReadiness.inputs,
        dimensionResults: juniperPreviousReadiness.dimensions,
        rawWeightedScore: juniperPreviousReadiness.rawWeightedScore,
        activeCaps: juniperPreviousReadiness.activeCaps,
        finalScore: juniperPreviousReadiness.finalScore,
        label: juniperPreviousReadiness.label,
        explanation: juniperPreviousReadiness.explanation,
        changedRecordIds: juniperPreviousReadiness.changedRecordIds,
        calculatedAt: new Date(juniperPreviousReadiness.calculatedAt),
        createdAt: appliedAt,
      },
      {
        id: juniperCurrentReadiness.id,
        workspaceId,
        projectId,
        policyVersion: juniperCurrentReadiness.policyVersion,
        previousCalculationId: juniperPreviousReadiness.id,
        inputs: juniperCurrentReadiness.inputs,
        dimensionResults: juniperCurrentReadiness.dimensions,
        rawWeightedScore: juniperCurrentReadiness.rawWeightedScore,
        activeCaps: juniperCurrentReadiness.activeCaps,
        finalScore: juniperCurrentReadiness.finalScore,
        label: juniperCurrentReadiness.label,
        explanation: juniperCurrentReadiness.explanation,
        changedRecordIds: juniperCurrentReadiness.changedRecordIds,
        calculatedAt: new Date(juniperCurrentReadiness.calculatedAt),
        createdAt: appliedAt,
      },
    ]);
    await transaction.insert(seedVersions).values({
      id: JUNIPER_READINESS_SEED_ID,
      version: 1,
      checksum: JUNIPER_READINESS_SEED_CHECKSUM,
      appliedAt,
    });
    return { id: JUNIPER_READINESS_SEED_ID, version: 1, status: 'applied' };
  });
}
