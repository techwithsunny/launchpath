import { CanonicalDataMigrationRepository } from '@/adapters/portfolio-demo/canonical-data-migration-repository';

const repository = new CanonicalDataMigrationRepository();

export async function getPublicDataMigrationCatalogue(projectSlug: string) {
  try {
    const catalogue = await repository.findBySlug(projectSlug);
    return catalogue
      ? ({ status: 'found', catalogue } as const)
      : ({ status: 'not-found' } as const);
  } catch {
    return { status: 'unavailable' } as const;
  }
}
