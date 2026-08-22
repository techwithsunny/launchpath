import { canApprovePreview } from '../../domain/reconciliation';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { juniperReconciliationSeed } from '../../fixtures/juniper-reconciliation';

export function buildReconciliationWorkspace(slug: string) {
  if (slug !== juniperMetricsSeed.project.slug) return null;
  return {
    projectSlug: slug,
    fictionalNotice: juniperMetricsSeed.project.fictionalNotice,
    reconciliation: juniperReconciliationSeed,
    approvable: canApprovePreview(juniperReconciliationSeed.preview),
  } as const;
}
