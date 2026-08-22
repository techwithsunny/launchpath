import { CanonicalDiscoveryRepository } from '@/adapters/portfolio-demo/canonical-discovery-repository';
import type { DiscoveryWorkspace } from '@/modules/discovery/workspace';

const repository = new CanonicalDiscoveryRepository();

export type PublicDiscoveryResult =
  | Readonly<{ status: 'found'; workspace: DiscoveryWorkspace }>
  | Readonly<{ status: 'not-found' }>
  | Readonly<{ status: 'unavailable' }>;

export async function getPublicDiscovery(
  slug: string,
): Promise<PublicDiscoveryResult> {
  try {
    const workspace = await repository.findBySlug(slug);
    return workspace === null
      ? { status: 'not-found' }
      : { status: 'found', workspace };
  } catch {
    return { status: 'unavailable' };
  }
}
