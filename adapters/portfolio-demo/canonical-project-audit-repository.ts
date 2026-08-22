import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import {
  buildProjectAuditTimeline,
  type ProjectAuditTimeline,
  type PublicProjectAuditRepository,
} from '../../modules/audit/timeline';

export class CanonicalProjectAuditRepository implements PublicProjectAuditRepository {
  async findBySlug(slug: string): Promise<ProjectAuditTimeline | null> {
    if (slug !== juniperMetricsSeed.project.slug) return null;
    return buildProjectAuditTimeline(juniperMetricsSeed);
  }
}
