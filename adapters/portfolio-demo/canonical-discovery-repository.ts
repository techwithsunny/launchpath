import { juniperDiscoverySeed } from '../../fixtures/juniper-discovery';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import {
  buildDiscoveryWorkspace,
  type DiscoveryWorkspace,
  type PublicDiscoveryRepository,
} from '../../modules/discovery/workspace';

export class CanonicalDiscoveryRepository implements PublicDiscoveryRepository {
  async findBySlug(slug: string): Promise<DiscoveryWorkspace | null> {
    if (slug !== juniperMetricsSeed.project.slug) return null;
    return buildDiscoveryWorkspace({
      discovery: juniperDiscoverySeed,
      project: juniperMetricsSeed,
    });
  }
}
