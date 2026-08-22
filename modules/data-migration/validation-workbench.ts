import { VALIDATION_EXECUTION_LIMITS } from '../../domain/validation-engine';
import { juniperValidationSeed } from '../../fixtures/juniper-validation';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';

export type ValidationWorkbench = Readonly<{
  projectSlug: string;
  customerName: string;
  fictionalNotice: string;
  limits: typeof VALIDATION_EXECUTION_LIMITS;
  validation: typeof juniperValidationSeed;
}>;

export function buildValidationWorkbench(
  slug: string,
): ValidationWorkbench | null {
  if (slug !== juniperMetricsSeed.project.slug) return null;
  return {
    projectSlug: slug,
    customerName: juniperMetricsSeed.customer.name,
    fictionalNotice: juniperMetricsSeed.project.fictionalNotice,
    limits: VALIDATION_EXECUTION_LIMITS,
    validation: juniperValidationSeed,
  };
}
