'use client';

import { createAuthClient } from 'better-auth/react';
import { useRouter } from 'next/navigation';

import { Field, Section } from '@/components/assurance/parts';
import { WorkflowForm, type FormState } from '@/components/workflow-form';

import { deleteAccountAction } from './actions';

const authClient = createAuthClient();

/** Turns an auth call into a form result without showing the provider's words. */
async function attempt(
  call: Promise<Readonly<{ error: unknown }>>,
  success: string,
  failure: string,
  refresh: () => void,
): Promise<FormState> {
  const { error } = await call.catch(() => ({ error: true }));
  if (!error) refresh();
  return error
    ? { status: 'error', message: failure }
    : { status: 'success', message: success };
}

const text = (data: FormData, name: string) => String(data.get(name) ?? '');

function PasswordField({
  label,
  name,
  complete,
}: Readonly<{
  label: string;
  name: string;
  complete: 'current-password' | 'new-password';
}>) {
  return (
    <label>
      <span>{label}</span>
      <input
        autoComplete={complete}
        maxLength={128}
        minLength={complete === 'new-password' ? 12 : undefined}
        name={name}
        required
        type="password"
      />
    </label>
  );
}

export function AccountForms({
  name,
  otherSessions,
}: Readonly<{ name: string; otherSessions: number }>) {
  const { refresh } = useRouter();
  return (
    <>
      <Section
        intro="Other members see this next to what you record."
        title="Your name"
      >
        <WorkflowForm
          send={async (_previous, data) => {
            const next = text(data, 'name').trim();
            if (next.length < 2 || next.length > 160)
              return {
                status: 'error',
                message: 'Use between 2 and 160 characters.',
              };
            return attempt(
              authClient.updateUser({ name: next }),
              'Your name is changed.',
              'Your name could not be changed just now.',
              refresh,
            );
          }}
          submit="Change name"
        >
          <Field label="Name" name="name" value={name} />
        </WorkflowForm>
      </Section>
      <Section
        intro="Changing it signs you out on every other device."
        title="Password"
      >
        <WorkflowForm
          send={(_previous, data) =>
            attempt(
              authClient.changePassword({
                currentPassword: text(data, 'currentPassword'),
                newPassword: text(data, 'newPassword'),
                revokeOtherSessions: true,
              }),
              'Your password is changed.',
              'That did not work. Check your current password, and use at least 12 characters for the new one.',
              refresh,
            )
          }
          submit="Change password"
        >
          <PasswordField
            complete="current-password"
            label="Current password"
            name="currentPassword"
          />
          <PasswordField
            complete="new-password"
            label="New password"
            name="newPassword"
          />
        </WorkflowForm>
      </Section>
      <Section
        intro="A device you sign out here can stay in for up to five minutes."
        title="Other devices"
      >
        <p>
          {otherSessions === 0
            ? 'You are not signed in anywhere else.'
            : `You are signed in on ${otherSessions} other ${otherSessions === 1 ? 'device' : 'devices'}.`}
        </p>
        {otherSessions > 0 ? (
          <WorkflowForm
            send={() =>
              attempt(
                authClient.revokeOtherSessions(),
                'Every other device is signed out.',
                'The other devices could not be signed out just now.',
                refresh,
              )
            }
            submit="Sign out everywhere else"
          />
        ) : null}
      </Section>
      <Section
        intro="Your sign-in details are deleted and you leave every workspace. Your name on past changes becomes Former member. Signatures and handovers you already issued keep your name, because they are records of what was signed. You cannot undo this."
        title="Delete your account"
      >
        <WorkflowForm
          send={async (previous, data) => {
            const result = await deleteAccountAction(previous, data);
            if (result.status === 'success') {
              await authClient.signOut().catch(() => {});
              window.location.assign('/');
            }
            return result;
          }}
          submit="Delete my account"
        >
          <PasswordField
            complete="current-password"
            label="Your password"
            name="password"
          />
          <label className="assurance-tick">
            <input name="understood" required type="checkbox" />
            <span>I understand this cannot be undone</span>
          </label>
        </WorkflowForm>
      </Section>
    </>
  );
}
