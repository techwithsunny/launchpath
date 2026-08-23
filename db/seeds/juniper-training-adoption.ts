import { eq } from 'drizzle-orm';

import { deterministicId } from '../../domain/determinism';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { juniperTrainingAdoptionSeed } from '../../fixtures/juniper-training-adoption';
import type { LaunchPathDatabase } from '../client';
import {
  adoptionMeasurements,
  adoptionMetrics,
  seedVersions,
  trainingAssetRequirements,
  trainingAssets,
  trainingCohorts,
  trainingSessions,
} from '../schema';
import type { SeedResult } from './juniper-metrics';

export const JUNIPER_TRAINING_ADOPTION_SEED_ID =
  'launchpath.public.juniper-metrics.training-adoption';
export const JUNIPER_TRAINING_ADOPTION_SEED_CHECKSUM =
  'sha256:1adb7990287aa81e07313d53d403e4b253043444673fe94bc59e94b4cc687a87';
const appliedAt = new Date('2026-10-02T18:00:00.000Z');

export async function seedJuniperTrainingAdoption(
  database: LaunchPathDatabase,
): Promise<SeedResult> {
  return database.transaction(async (transaction) => {
    const [existing] = await transaction
      .select()
      .from(seedVersions)
      .where(eq(seedVersions.id, JUNIPER_TRAINING_ADOPTION_SEED_ID))
      .limit(1);
    if (existing) {
      if (
        existing.version !== 1 ||
        existing.checksum !== JUNIPER_TRAINING_ADOPTION_SEED_CHECKSUM
      )
        throw new Error(
          'The Juniper training and adoption seed has an unexpected checksum.',
        );
      return {
        id: JUNIPER_TRAINING_ADOPTION_SEED_ID,
        version: 1,
        status: 'current',
      };
    }
    const workspaceId = juniperMetricsSeed.workspace.id;
    const projectId = juniperMetricsSeed.project.id;
    await transaction.insert(trainingAssets).values(
      juniperTrainingAdoptionSeed.assets.map((asset) => ({
        id: asset.id,
        workspaceId,
        projectId,
        title: asset.title,
        audience: asset.audience,
        format: asset.format,
        owner: asset.owner,
        versionNumber: asset.version,
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(trainingAssetRequirements).values(
      juniperTrainingAdoptionSeed.assets.flatMap((asset) =>
        asset.requirementIds.map((requirementId) => ({
          id: deterministicId<'training-asset-requirement'>(
            'training-asset-requirement',
            `${asset.id} ${requirementId}`,
          ),
          workspaceId,
          projectId,
          assetId: asset.id,
          requirementId,
          createdAt: appliedAt,
        })),
      ),
    );
    await transaction.insert(trainingCohorts).values(
      juniperTrainingAdoptionSeed.cohorts.map((cohort) => ({
        ...cohort,
        workspaceId,
        projectId,
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(trainingSessions).values(
      juniperTrainingAdoptionSeed.sessions.map((session) => ({
        ...session,
        workspaceId,
        projectId,
        feedbackAverage: Math.round(session.feedbackAverage * 100),
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(adoptionMetrics).values(
      juniperTrainingAdoptionSeed.metrics.map((metric) => ({
        id: metric.id,
        workspaceId,
        projectId,
        name: metric.name,
        owner: metric.owner,
        source: metric.source,
        baseline: metric.baseline,
        target: metric.target,
        unit: metric.unit,
        cadence: metric.cadence,
        caveat: metric.caveat,
        direction: metric.direction,
        definedAt: new Date(metric.definedAt),
        createdAt: appliedAt,
      })),
    );
    await transaction.insert(adoptionMeasurements).values(
      juniperTrainingAdoptionSeed.metrics.flatMap((metric) =>
        metric.measurements.map((measurement) => ({
          ...measurement,
          workspaceId,
          projectId,
          metricId: metric.id,
          createdAt: appliedAt,
        })),
      ),
    );
    await transaction.insert(seedVersions).values({
      id: JUNIPER_TRAINING_ADOPTION_SEED_ID,
      version: 1,
      checksum: JUNIPER_TRAINING_ADOPTION_SEED_CHECKSUM,
      appliedAt,
    });
    return {
      id: JUNIPER_TRAINING_ADOPTION_SEED_ID,
      version: 1,
      status: 'applied',
    };
  });
}
