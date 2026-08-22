import { CanonicalScopeRepository } from '@/adapters/portfolio-demo/canonical-scope-repository';
import type { ScopeWorkspace } from '@/modules/scope/workspace';

const repository = new CanonicalScopeRepository();

export type PublicScopeResult =
  | Readonly<{ status: 'found'; workspace: ScopeWorkspace }>
  | Readonly<{ status: 'not-found' }>
  | Readonly<{ status: 'unavailable' }>;

export async function getPublicScope(slug: string): Promise<PublicScopeResult> {
  try {
    const workspace = await repository.findBySlug(slug);
    return workspace === null
      ? { status: 'not-found' }
      : { status: 'found', workspace };
  } catch {
    return { status: 'unavailable' };
  }
}
