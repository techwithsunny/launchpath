import { juniperDataMigrationSeed } from '../../fixtures/juniper-data-migration';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { juniperMappingSeed } from '../../fixtures/juniper-mappings';
import {
  buildDataMigrationCatalogue,
  type DataMigrationCatalogue,
  type PublicDataMigrationRepository,
} from '../../modules/data-migration/catalogue';

export class CanonicalDataMigrationRepository implements PublicDataMigrationRepository {
  async findBySlug(slug: string): Promise<DataMigrationCatalogue | null> {
    if (slug !== juniperMetricsSeed.project.slug) return null;
    return buildDataMigrationCatalogue({
      data: juniperDataMigrationSeed,
      project: juniperMetricsSeed,
      mappings: juniperMappingSeed,
    });
  }
}
