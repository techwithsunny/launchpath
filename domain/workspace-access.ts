import {
  workspaceRoleLabel,
  type MembershipStatus,
  type WorkspaceRole,
} from './workspace-permissions';

const DAY_MS = 24 * 60 * 60 * 1000;
export const INVITATION_LIFETIME_MS = 7 * DAY_MS;
export const NOTICE_RETENTION_MS = 90 * DAY_MS;
export const OPEN_INVITATION_LIMIT = 20;
export const MEMBER_LIMIT = 50;

/** Ownership is handed over by a person, never by whoever holds a link. */
export const invitableRoles = [
  'implementation-lead',
  'contributor',
  'viewer',
] as const satisfies readonly WorkspaceRole[];

type Member = Readonly<{
  userId: string;
  role: WorkspaceRole;
  status: MembershipStatus;
}>;

/** True when someone other than this person can still run the workspace. */
export function hasOtherOwner(
  members: readonly Member[],
  userId: string,
): boolean {
  return members.some(
    (member) =>
      member.userId !== userId &&
      member.role === 'owner' &&
      member.status === 'active',
  );
}

export type InvitationState = 'open' | 'used' | 'withdrawn' | 'expired';

export function invitationState(
  invitation: Readonly<{
    expiresAt: Date;
    acceptedAt: Date | null;
    revokedAt: Date | null;
  }>,
  now: Date,
): InvitationState {
  if (invitation.acceptedAt) return 'used';
  if (invitation.revokedAt) return 'withdrawn';
  return invitation.expiresAt <= now ? 'expired' : 'open';
}

export type NoticeKind =
  | 'signer-assigned'
  | 'signature-out-of-date'
  | 'go-live-decided'
  | 'handover-issued'
  | 'role-changed'
  | 'access-restored';

/** Says what happened and where to look, without repeating any record text. */
export function describeNotice(
  notice: Readonly<{
    kind: NoticeKind;
    detail: string | null;
    projectName: string | null;
  }>,
): Readonly<{ text: string; path: string | null }> {
  const project = notice.projectName ?? 'a project';
  const goLive = 'assurance/go-live';
  switch (notice.kind) {
    case 'signer-assigned':
      return {
        text: `You are named to sign for ${project} as ${notice.detail}.`,
        path: goLive,
      };
    case 'signature-out-of-date':
      return {
        text: `The scope of ${project} changed, so your signature is out of date.`,
        path: goLive,
      };
    case 'go-live-decided':
      return {
        text: `Go-live for ${project} was ${notice.detail === 'deferred' ? 'put off' : notice.detail?.replaceAll('-', ' ')}.`,
        path: goLive,
      };
    case 'handover-issued':
      return {
        text: `Handover version ${notice.detail} of ${project} was issued.`,
        path: `handover/${notice.detail}`,
      };
    case 'role-changed':
      return {
        text: `Your role is now ${workspaceRoleLabel(notice.detail as WorkspaceRole).toLowerCase()}.`,
        path: null,
      };
    case 'access-restored':
      return { text: 'Your access was turned back on.', path: null };
  }
}
