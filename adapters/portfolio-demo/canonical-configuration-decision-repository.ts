import { juniperConfigurationDecisionsSeed } from '../../fixtures/juniper-configuration-decisions';
import { juniperDiscoverySeed } from '../../fixtures/juniper-discovery';
import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import {
  buildConfigurationDecisionLog,
  type ConfigurationDecisionLog,
  type PublicConfigurationDecisionRepository,
} from '../../modules/scope/decision-log';

export class CanonicalConfigurationDecisionRepository implements PublicConfigurationDecisionRepository {
  async findBySlug(slug: string): Promise<ConfigurationDecisionLog | null> {
    if (slug !== juniperMetricsSeed.project.slug) return null;
    return buildConfigurationDecisionLog({
      decisions: juniperConfigurationDecisionsSeed,
      discovery: juniperDiscoverySeed,
      project: juniperMetricsSeed,
    });
  }
}
