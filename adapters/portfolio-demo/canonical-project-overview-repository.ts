import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { northstarFreightSeed } from '../../fixtures/northstar-freight';
import {
  buildProjectOverview,
  type ProjectOverview,
  type PublicProjectOverviewRepository,
} from '../../modules/projects/overview';

export class CanonicalProjectOverviewRepository implements PublicProjectOverviewRepository {
  async findBySlug(slug: string): Promise<ProjectOverview | null> {
    if (slug === juniperMetricsSeed.project.slug)
      return buildProjectOverview(juniperMetricsSeed);
    if (slug === northstarFreightSeed.project.slug)
      return buildProjectOverview(northstarFreightSeed);
    return null;
  }
}
