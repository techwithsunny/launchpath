import { CanonicalConfigurationDecisionRepository } from '@/adapters/portfolio-demo/canonical-configuration-decision-repository';

const repository = new CanonicalConfigurationDecisionRepository();

export async function getPublicConfigurationDecisions(projectSlug: string) {
  try {
    const log = await repository.findBySlug(projectSlug);
    return log
      ? ({ status: 'found', log } as const)
      : ({ status: 'not-found' } as const);
  } catch {
    return { status: 'unavailable' } as const;
  }
}
