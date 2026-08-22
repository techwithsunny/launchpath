import {
  adoptionTrend,
  requirementTrainingCoverage,
  summarizeTraining,
} from '../../domain/training-adoption';
import { juniperDiscoverySeed } from '../../fixtures/juniper-discovery';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { juniperTrainingAdoptionSeed } from '../../fixtures/juniper-training-adoption';

export function buildTrainingAdoptionWorkspace(slug: string) {
  if (slug !== juniperMetricsSeed.project.slug) return null;
  const cohorts = new Map(
    juniperTrainingAdoptionSeed.cohorts.map((cohort) => [cohort.id, cohort]),
  );
  return {
    fictionalNotice: juniperMetricsSeed.project.fictionalNotice,
    ...juniperTrainingAdoptionSeed,
    training: summarizeTraining(juniperTrainingAdoptionSeed.sessions),
    coverage: requirementTrainingCoverage(
      juniperDiscoverySeed.requirements.map(({ id }) => id),
      juniperTrainingAdoptionSeed.assets,
    ),
    requirements: juniperDiscoverySeed.requirements,
    sessions: juniperTrainingAdoptionSeed.sessions.map((session) => ({
      ...session,
      cohort: cohorts.get(session.cohortId)!,
    })),
    trends: juniperTrainingAdoptionSeed.metrics.map(adoptionTrend),
  } as const;
}
