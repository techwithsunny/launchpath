import { requiredSignOffGate } from '../../domain/sign-off';
import { juniperDefectSeed } from '../../fixtures/juniper-defects';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { juniperSignOffSeed } from '../../fixtures/juniper-sign-off';

export function buildSignOffWorkspace(slug: string) {
  if (slug !== juniperMetricsSeed.project.slug) return null;
  return {
    ...juniperSignOffSeed,
    fictionalNotice: juniperMetricsSeed.project.fictionalNotice,
    knownIssues: juniperDefectSeed.defects.filter(
      ({ state }) => state === 'accepted-known-issue',
    ),
    gate: requiredSignOffGate(
      juniperSignOffSeed.requiredSigners,
      juniperSignOffSeed.events,
      juniperSignOffSeed.changes,
    ),
  } as const;
}
