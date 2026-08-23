import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { northstarFreightSeed } from '../../fixtures/northstar-freight';
import {
  buildProjectAuditTimeline,
  type ProjectAuditTimeline,
  type PublicProjectAuditRepository,
} from '../../modules/audit/timeline';

export class CanonicalProjectAuditRepository implements PublicProjectAuditRepository {
  async findBySlug(slug: string): Promise<ProjectAuditTimeline | null> {
    if (slug === juniperMetricsSeed.project.slug)
      return buildProjectAuditTimeline(juniperMetricsSeed);
    if (slug === northstarFreightSeed.project.slug)
      return buildProjectAuditTimeline(northstarFreightSeed);
    return null;
  }
}
