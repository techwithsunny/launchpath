import { CanonicalProjectAuditRepository } from '@/adapters/portfolio-demo/canonical-project-audit-repository';
import type { ProjectAuditTimeline } from '@/modules/audit/timeline';

const repository = new CanonicalProjectAuditRepository();

export type PublicActivityResult =
  | Readonly<{ status: 'found'; timeline: ProjectAuditTimeline }>
  | Readonly<{ status: 'not-found' }>
  | Readonly<{ status: 'unavailable' }>;

export async function getPublicProjectActivity(
  slug: string,
): Promise<PublicActivityResult> {
  try {
    const timeline = await repository.findBySlug(slug);
    return timeline === null
      ? { status: 'not-found' }
      : { status: 'found', timeline };
  } catch {
    return { status: 'unavailable' };
  }
}
