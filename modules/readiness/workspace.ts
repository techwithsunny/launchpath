import { DEFAULT_READINESS_POLICY_V1 } from '../../domain/readiness-policy';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import {
  juniperCurrentReadiness,
  juniperPreviousReadiness,
} from '../../fixtures/juniper-readiness';

const dimensionNames = {
  'discovery-scope': 'Discovery and scope',
  'configuration-decisions': 'Configuration and decisions',
  'data-migration': 'Data migration',
  integrations: 'Integrations',
  'uat-defects': 'UAT and defects',
  'training-adoption': 'Training and adoption',
  'delivery-governance': 'Delivery governance',
} as const;

export function buildReadinessWorkspace(slug: string) {
  if (slug !== juniperMetricsSeed.project.slug) return null;
  return {
    fictionalNotice: juniperMetricsSeed.project.fictionalNotice,
    policy: DEFAULT_READINESS_POLICY_V1,
    current: juniperCurrentReadiness,
    previous: juniperPreviousReadiness,
    dimensions: juniperCurrentReadiness.dimensions.map((dimension) => ({
      ...dimension,
      name: dimensionNames[dimension.id],
      weightPercent: dimension.weightBasisPoints / 100,
    })),
  } as const;
}
