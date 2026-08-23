import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import { northstarFreightSeed } from '@/fixtures/northstar-freight';
import {
  findPublicProjectRecord,
  type PublicProjectRecord,
} from '@/modules/projects/public-records';

export async function getPublicProjectRecord(
  projectSlug: string,
  recordType: string,
  recordSlug: string,
): Promise<PublicProjectRecord | null> {
  const source =
    projectSlug === juniperMetricsSeed.project.slug
      ? juniperMetricsSeed
      : projectSlug === northstarFreightSeed.project.slug
        ? northstarFreightSeed
        : null;
  if (!source) return null;
  return findPublicProjectRecord(source, recordType, recordSlug);
}
