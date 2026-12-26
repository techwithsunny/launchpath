import { and, eq } from 'drizzle-orm';

import type { Transaction } from '../assurance/command';
import { workspaceMemberships } from '../schema';

/**
 * Private writes call this just before their audit event. Permission is checked
 * when a request starts, so without it someone suspended a moment later could
 * still finish a change. The shared lock makes a suspension wait its turn.
 */
export async function confirmActiveMember(
  tx: Transaction,
  workspaceId: string,
  userId: string,
): Promise<void> {
  const [member] = await tx
    .select({ status: workspaceMemberships.status })
    .from(workspaceMemberships)
    .where(
      and(
        eq(workspaceMemberships.workspaceId, workspaceId),
        eq(workspaceMemberships.userId, userId),
      ),
    )
    .for('share');
  if (member?.status !== 'active')
    throw new Error('The member lost access before this change was saved.');
}
