import { SANDBOX_CSV_LIMITS } from '../../domain/csv-upload';
import type { JuniperDataMigrationSeed } from '../../fixtures/juniper-data-migration';
import type { juniperMappingSeed } from '../../fixtures/juniper-mappings';
import type { JuniperMetricsSeed } from '../../fixtures/juniper-metrics';

export type DataMigrationCatalogue = Readonly<{
  projectSlug: string;
  customerName: string;
  fictionalNotice: string;
  limits: typeof SANDBOX_CSV_LIMITS;
  objects: JuniperDataMigrationSeed['targetObjects'];
  files: JuniperDataMigrationSeed['files'];
  mappingSets: typeof juniperMappingSeed.mappingSets;
  preview: typeof juniperMappingSeed.preview;
}>;

export interface PublicDataMigrationRepository {
  findBySlug(slug: string): Promise<DataMigrationCatalogue | null>;
}

export function buildDataMigrationCatalogue(
  source: Readonly<{
    data: JuniperDataMigrationSeed;
    project: JuniperMetricsSeed;
    mappings: typeof juniperMappingSeed;
  }>,
): DataMigrationCatalogue {
  if (source.data.targetObjects.some((object) => object.status !== 'published'))
    throw new Error(
      'The public catalogue only exposes published target schemas.',
    );
  if (source.data.files.some((file) => !file.syntheticDataDeclared))
    throw new Error('Every public CSV fixture needs a synthetic declaration.');
  return {
    projectSlug: source.project.project.slug,
    customerName: source.project.customer.name,
    fictionalNotice: source.project.project.fictionalNotice,
    limits: SANDBOX_CSV_LIMITS,
    objects: source.data.targetObjects,
    files: source.data.files,
    mappingSets: source.mappings.mappingSets,
    preview: source.mappings.preview,
  };
}
