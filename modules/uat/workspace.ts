import { requirementCoverage, validateUatCoverage } from '../../domain/uat';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { juniperUatSeed } from '../../fixtures/juniper-uat';

export function buildUatWorkspace(slug: string) {
  if (slug !== juniperMetricsSeed.project.slug) return null;
  const validation = validateUatCoverage(juniperUatSeed.cases);
  if (!validation.ok) throw new Error(validation.error.message);
  return {
    projectSlug: slug,
    fictionalNotice: juniperMetricsSeed.project.fictionalNotice,
    uat: juniperUatSeed,
    coverage: requirementCoverage(
      juniperUatSeed.requirements.map(({ id }) => id),
      juniperUatSeed.cases,
    ),
    validation: validation.value,
  } as const;
}
