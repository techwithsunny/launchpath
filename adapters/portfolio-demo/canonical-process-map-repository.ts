import { juniperDiscoverySeed } from '../../fixtures/juniper-discovery';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { juniperProcessMapSeed } from '../../fixtures/juniper-process-map';
import {
  buildProcessMapWorkspace,
  type ProcessMapWorkspace,
  type PublicProcessMapRepository,
} from '../../modules/discovery/process-map';

export class CanonicalProcessMapRepository implements PublicProcessMapRepository {
  async findBySlug(slug: string): Promise<ProcessMapWorkspace | null> {
    if (slug !== juniperMetricsSeed.project.slug) return null;
    return buildProcessMapWorkspace({
      process: juniperProcessMapSeed,
      discovery: juniperDiscoverySeed,
      project: juniperMetricsSeed,
    });
  }
}
