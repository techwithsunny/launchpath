import { CanonicalProjectOverviewRepository } from '@/adapters/portfolio-demo/canonical-project-overview-repository';
import type { ProjectOverview } from '@/modules/projects/overview';

const repository = new CanonicalProjectOverviewRepository();

export type PublicOverviewResult =
  | Readonly<{ status: 'found'; overview: ProjectOverview }>
  | Readonly<{ status: 'not-found' }>
  | Readonly<{ status: 'unavailable' }>;

export async function getPublicProjectOverview(
  slug: string,
): Promise<PublicOverviewResult> {
  try {
    const overview = await repository.findBySlug(slug);
    return overview === null
      ? { status: 'not-found' }
      : { status: 'found', overview };
  } catch {
    return { status: 'unavailable' };
  }
}
