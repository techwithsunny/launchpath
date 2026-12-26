import {
  dayOf,
  Facts,
  Field,
  RecordCard,
  Reveal,
  Section,
  Select,
} from '@/components/assurance/parts';
import type { WorkspaceSettings } from '@/db/workspaces/access';
import { invitableRoles } from '@/domain/workspace-access';
import {
  workspaceRoleLabel,
  workspaceRoles,
  type WorkspaceRole,
} from '@/domain/workspace-permissions';

import { SettingsForm } from './settings-forms';

type Props = Readonly<{
  settings: WorkspaceSettings;
  workspaceSlug: string;
  userId: string;
}>;

const roleOptions = (roles: readonly WorkspaceRole[]) =>
  roles.map((role) => [role, workspaceRoleLabel(role)] as const);

const timeOf = (at: Date) =>
  `${at.toISOString().slice(0, 16).replace('T', ' ')} UTC`;

function Members({ settings, workspaceSlug, userId }: Props) {
  return (
    <Section
      intro="Only owners see this page. A change to someone's access works from their next click."
      title="Members"
    >
      {settings.members.map((member) => {
        const hidden = {
          memberId: member.id,
          expectedVersion: member.version,
        };
        const suspended = member.status === 'suspended';
        return (
          <RecordCard
            coordinate={`Joined ${dayOf(member.joinedAt)}`}
            key={member.id}
            status={member.status}
            title={`${member.name}${member.userId === userId ? ' (you)' : ''}, ${workspaceRoleLabel(member.role).toLowerCase()}`}
          >
            <Reveal summary={`Change what ${member.name} can do`}>
              <SettingsForm
                hidden={hidden}
                intent="member.role"
                submit="Change role"
                workspaceSlug={workspaceSlug}
              >
                <Select
                  label="Role"
                  name="role"
                  options={roleOptions(workspaceRoles)}
                  value={member.role}
                />
              </SettingsForm>
              <SettingsForm
                hidden={hidden}
                intent={suspended ? 'member.reactivate' : 'member.suspend'}
                submit={suspended ? 'Give access back' : 'Suspend'}
                workspaceSlug={workspaceSlug}
              >
                <p>
                  {suspended
                    ? 'They can open the workspace again with the same role.'
                    : 'They cannot open the workspace until you give access back.'}
                </p>
              </SettingsForm>
              <SettingsForm
                hidden={hidden}
                intent="member.remove"
                submit="Remove"
                workspaceSlug={workspaceSlug}
              >
                <p>
                  They leave the workspace. What they recorded stays, with their
                  name on it.
                </p>
              </SettingsForm>
            </Reveal>
          </RecordCard>
        );
      })}
    </Section>
  );
}

function Invitations({ settings, workspaceSlug }: Props) {
  return (
    <Section
      intro="LaunchPath sends no email. Make a link and send it yourself. Whoever opens it first can join, so send it only to the person you mean."
      title="Invitations"
    >
      {settings.invitations.length === 0 ? <p>No open invitation.</p> : null}
      {settings.invitations.map((invitation) => (
        <RecordCard
          coordinate={`Made ${timeOf(invitation.createdAt)}`}
          key={invitation.id}
          status="waiting"
          title={`${workspaceRoleLabel(invitation.role)}, works until ${dayOf(invitation.expiresAt)}`}
        >
          <SettingsForm
            hidden={{ invitationId: invitation.id }}
            intent="invitation.withdraw"
            submit="Withdraw link"
            workspaceSlug={workspaceSlug}
          />
        </RecordCard>
      ))}
      <SettingsForm
        intent="invitation.create"
        primary
        submit="Make a link"
        workspaceSlug={workspaceSlug}
      >
        <Select
          hint="You can make someone an owner after they join"
          label="They join as"
          name="role"
          options={roleOptions(invitableRoles)}
          value="contributor"
        />
      </SettingsForm>
    </Section>
  );
}

const events: Readonly<Record<string, string>> = {
  'workspace.created': 'created the workspace',
  'workspace.rename': 'renamed the workspace',
  'invitation.create': 'made an invitation link',
  'invitation.withdraw': 'withdrew an invitation link',
  'invitation.accepted': 'joined with a link',
  'member.role': 'changed the role of',
  'member.suspend': 'suspended',
  'member.reactivate': 'gave access back to',
  'member.remove': 'removed',
  'account.deleted': 'deleted their account',
};

function describeEvent(event: WorkspaceSettings['log'][number]) {
  const role = event.summary?.role;
  const about = event.action.startsWith('member.') ? ` ${event.subject}` : '';
  const as =
    typeof role === 'string' &&
    ['member.role', 'invitation.create', 'invitation.accepted'].includes(
      event.action,
    )
      ? ` (${workspaceRoleLabel(role as WorkspaceRole).toLowerCase()})`
      : '';
  return `${event.actor} ${events[event.action] ?? event.action}${about}${as}`;
}

export function Settings(props: Props) {
  const { settings, workspaceSlug } = props;
  return (
    <>
      <Members {...props} />
      <Invitations {...props} />
      <Section
        intro="Figures for this workspace, worked out when you opened the page."
        title="Health"
      >
        <Facts
          rows={[
            [
              'Active members',
              settings.members.filter(({ status }) => status === 'active')
                .length,
            ],
            ['Projects', settings.projectCount],
            ['Open invitations', settings.invitations.length],
            ['Files waiting to be removed', settings.filesAwaitingRemoval],
          ]}
        />
      </Section>
      <Section
        intro="The last 50 changes to who can do what. Nobody can edit or delete this."
        title="Access log"
      >
        <ol className="assurance-list">
          {settings.log.map((event) => (
            <li key={event.id}>
              {timeOf(event.at)}: {describeEvent(event)}
            </li>
          ))}
        </ol>
      </Section>
      <Section
        intro="The name people see. The web address stays the same."
        title="Name"
      >
        <SettingsForm
          hidden={{ expectedVersion: settings.workspace.version }}
          intent="workspace.rename"
          submit="Rename"
          workspaceSlug={workspaceSlug}
        >
          <Field
            label="Workspace name"
            name="name"
            value={settings.workspace.name}
          />
        </SettingsForm>
      </Section>
      <Section
        intro="Everyone loses access at once, you included. Open links stop working and uploaded files are marked for removal. Projects and their history are kept but nobody can open them, because the audit history cannot be erased. You cannot undo this here."
        title="Close this workspace"
      >
        <Reveal summary="Close the workspace">
          <SettingsForm
            intent="workspace.close"
            submit="Close for everyone"
            workspaceSlug={workspaceSlug}
          >
            <Field
              hint={`Type ${settings.workspace.name}`}
              label="Workspace name"
              name="confirmName"
            />
          </SettingsForm>
        </Reveal>
      </Section>
    </>
  );
}
