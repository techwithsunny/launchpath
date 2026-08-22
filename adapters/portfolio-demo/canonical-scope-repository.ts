import { juniperDiscoverySeed } from '../../fixtures/juniper-discovery';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { juniperScopeSeed } from '../../fixtures/juniper-scope';
import {
  buildScopeWorkspace,
  type PublicScopeRepository,
  type ScopeWorkspace,
} from '../../modules/scope/workspace';

export class CanonicalScopeRepository implements PublicScopeRepository {
  async findBySlug(slug: string): Promise<ScopeWorkspace | null> {
    if (slug !== juniperMetricsSeed.project.slug) return null;
    return buildScopeWorkspace({
      scope: juniperScopeSeed,
      discovery: juniperDiscoverySeed,
      project: juniperMetricsSeed,
    });
  }
}
