import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import {
  findPublicProjectRecord,
  type PublicProjectRecord,
} from '@/modules/projects/public-records';

export async function getPublicProjectRecord(
  projectSlug: string,
  recordType: string,
  recordSlug: string,
): Promise<PublicProjectRecord | null> {
  if (projectSlug !== juniperMetricsSeed.project.slug) return null;
  return findPublicProjectRecord(juniperMetricsSeed, recordType, recordSlug);
}
