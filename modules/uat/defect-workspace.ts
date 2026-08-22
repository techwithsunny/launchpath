import { defectGate } from '../../domain/defects';
import { juniperDefectSeed } from '../../fixtures/juniper-defects';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';

export function buildDefectWorkspace(slug: string) {
  if (slug !== juniperMetricsSeed.project.slug) return null;
  return {
    projectSlug: slug,
    fictionalNotice: juniperMetricsSeed.project.fictionalNotice,
    defects: juniperDefectSeed.defects,
    gate: defectGate(juniperDefectSeed.defects),
  } as const;
}
