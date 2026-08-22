import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import {
  buildProjectOverview,
  type ProjectOverview,
  type PublicProjectOverviewRepository,
} from '../../modules/projects/overview';

export class CanonicalProjectOverviewRepository implements PublicProjectOverviewRepository {
  async findBySlug(slug: string): Promise<ProjectOverview | null> {
    if (slug !== juniperMetricsSeed.project.slug) {
      return null;
    }

    return buildProjectOverview(juniperMetricsSeed);
  }
}
