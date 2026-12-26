'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';

import { openWorkspaceRuntime } from '@/adapters/workspaces/runtime';
import { isoTimestamp, workspaceId } from '@/domain/contracts';
import { deterministicId } from '@/domain/determinism';
import { normalizeWorkspaceSlug } from '@/domain/workspace-permissions';

export type CreateWorkspaceState = Readonly<{
  message?: string;
  status: 'idle' | 'error';
}>;

const workspaceSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z
    .string()
    .transform(normalizeWorkspaceSlug)
    .pipe(
      z
        .string()
        .min(2)
        .max(80)
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    ),
  fictionalOnly: z.literal('on'),
});

export async function createWorkspaceAction(
  _previous: CreateWorkspaceState,
  formData: FormData,
): Promise<CreateWorkspaceState> {
  const parsed = workspaceSchema.safeParse({
    name: formData.get('name'),
    slug: formData.get('slug'),
    fictionalOnly: formData.get('fictionalOnly'),
  });
  if (!parsed.success) {
    return {
      status: 'error',
      message:
        'Add a name and URL key, then confirm that this workspace will use fictional data only.',
    };
  }

  const runtime = await openWorkspaceRuntime('workspace.create');
  if (runtime.state === 'anonymous')
    redirect('/auth/sign-in?returnTo=/workspaces');
  if (runtime.state !== 'authenticated') {
    return {
      status: 'error',
      message: 'Workspace storage is unavailable. Try again shortly.',
    };
  }

  const naturalKey = `${runtime.user.authSubject}:${parsed.data.slug}`;
  const occurredAt = isoTimestamp(new Date().toISOString());
  let result;
  try {
    result = await runtime.repository.createOwnedWorkspace({
      id: workspaceId(deterministicId('workspace', naturalKey)),
      eventId: deterministicId('workspace-access-event', naturalKey),
      membershipId: deterministicId('workspace-membership', naturalKey),
      ownerUserId: runtime.user.id,
      name: parsed.data.name,
      slug: parsed.data.slug,
      occurredAt,
    });
  } finally {
    await runtime.close();
  }

  if (!result.created) {
    return {
      status: 'error',
      message: 'That workspace URL key is already in use. Choose another.',
    };
  }

  redirect(`/workspaces/${result.workspace.slug}`);
}
