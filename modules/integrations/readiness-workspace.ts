import { integrationReadiness } from '../../domain/integration-readiness';
import { juniperIntegrationSeed } from '../../fixtures/juniper-integrations';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';

export function buildIntegrationWorkspace(slug: string) {
  if (slug !== juniperMetricsSeed.project.slug) return null;
  return {
    projectSlug: slug,
    fictionalNotice: juniperMetricsSeed.project.fictionalNotice,
    integrations: juniperIntegrationSeed.integrations.map((integration) => ({
      ...integration,
      readiness: integrationReadiness(integration.checks),
    })),
  } as const;
}
