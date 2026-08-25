'use client';

import { createAuthClient } from 'better-auth/react';
import { useState, type FormEvent } from 'react';

type AuthFormProps = Readonly<{
  enabled: boolean;
  returnTo: string;
}>;

const authClient = createAuthClient();

export function AuthForm({ enabled, returnTo }: AuthFormProps) {
  const [mode, setMode] = useState<'sign-in' | 'create-account'>('sign-in');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!enabled || pending) return;

    setPending(true);
    setError(null);

    const fields = new FormData(event.currentTarget);
    const email = String(fields.get('email') ?? '').trim();
    const password = String(fields.get('password') ?? '');
    const name = String(fields.get('name') ?? '').trim();

    try {
      const response =
        mode === 'sign-in'
          ? await authClient.signIn.email({ email, password })
          : await authClient.signUp.email({
              email,
              password,
              name: name.length > 0 ? name : 'LaunchPath member',
            });

      if (response.error !== null) {
        setError(
          mode === 'sign-in'
            ? 'We could not sign you in. Check your details and try again.'
            : 'We could not create the account. Review the fields and try again.',
        );
        return;
      }

      window.location.assign(returnTo);
    } catch {
      setError('Authentication is temporarily unavailable. Please try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="auth-form-shell">
      <div className="auth-mode-switch" aria-label="Authentication choice">
        <button
          aria-pressed={mode === 'sign-in'}
          onClick={() => {
            setMode('sign-in');
            setError(null);
          }}
          type="button"
        >
          Sign in
        </button>
        <button
          aria-pressed={mode === 'create-account'}
          onClick={() => {
            setMode('create-account');
            setError(null);
          }}
          type="button"
        >
          Create account
        </button>
      </div>

      <form className="auth-form" onSubmit={submit}>
        {mode === 'create-account' ? (
          <label>
            Your name
            <input autoComplete="name" name="name" required type="text" />
          </label>
        ) : null}
        <label>
          Email address
          <input
            autoComplete="email"
            inputMode="email"
            name="email"
            required
            type="email"
          />
        </label>
        <label>
          Password
          <input
            autoComplete={
              mode === 'sign-in' ? 'current-password' : 'new-password'
            }
            minLength={12}
            name="password"
            required
            type="password"
          />
        </label>

        {error === null ? null : (
          <p className="form-message form-message--error" role="alert">
            {error}
          </p>
        )}

        <button
          className="button button--primary auth-submit"
          disabled={!enabled || pending}
          type="submit"
        >
          {pending
            ? 'Checking…'
            : mode === 'sign-in'
              ? 'Enter workspace'
              : 'Create private workspace account'}
        </button>
      </form>
    </div>
  );
}
