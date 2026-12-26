'use server';

import { reportServerError } from '@/adapters/observability/telemetry';
import { openWorkspaceRuntime } from '@/adapters/workspaces/runtime';
import { acceptInvitation, readInvitation } from '@/db/workspaces/access';
import { workspaceRoleLabel } from '@/domain/workspace-permissions';

export type InvitationAnswer = Readonly<
  | { state: 'invited'; workspaceName: string; role: string }
  | { state: 'joined'; workspaceSlug: string }
  | { state: 'refused'; message: string }
>;

const later = {
  state: 'refused',
  message: 'Invitations cannot be checked just now. Try again in a moment.',
} as const;

export async function lookAtInvitation(
  token: string,
): Promise<InvitationAnswer> {
  let close = async () => {};
  try {
    const runtime = await openWorkspaceRuntime('invitation.read');
    if (runtime.state !== 'authenticated') return later;
    close = runtime.close;
    const invitation = await readInvitation(runtime.database, String(token));
    return invitation
      ? {
          state: 'invited',
          workspaceName: invitation.workspaceName,
          role: workspaceRoleLabel(invitation.role).toLowerCase(),
        }
      : {
          state: 'refused',
          message: 'This link cannot be used. Ask for a new one.',
        };
  } catch (error) {
    reportServerError('action:invitation.failed', error);
    return later;
  } finally {
    await close();
  }
}

export async function joinWithInvitation(
  token: string,
): Promise<InvitationAnswer> {
  let close = async () => {};
  try {
    const runtime = await openWorkspaceRuntime('invitation.accept');
    if (runtime.state !== 'authenticated') return later;
    close = runtime.close;
    const result = await acceptInvitation(
      runtime.database,
      runtime.user.id,
      String(token),
    );
    return result.workspaceSlug
      ? { state: 'joined', workspaceSlug: result.workspaceSlug }
      : { state: 'refused', message: result.message };
  } catch (error) {
    reportServerError('action:invitation.failed', error);
    return later;
  } finally {
    await close();
  }
}
