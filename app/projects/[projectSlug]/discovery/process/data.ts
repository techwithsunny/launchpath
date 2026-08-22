import { CanonicalProcessMapRepository } from '@/adapters/portfolio-demo/canonical-process-map-repository';
import type { ProcessMapWorkspace } from '@/modules/discovery/process-map';

const repository = new CanonicalProcessMapRepository();

export type PublicProcessMapResult =
  | Readonly<{ status: 'found'; workspace: ProcessMapWorkspace }>
  | Readonly<{ status: 'not-found' }>
  | Readonly<{ status: 'unavailable' }>;

export async function getPublicProcessMap(
  slug: string,
): Promise<PublicProcessMapResult> {
  try {
    const workspace = await repository.findBySlug(slug);
    return workspace === null
      ? { status: 'not-found' }
      : { status: 'found', workspace };
  } catch {
    return { status: 'unavailable' };
  }
}
