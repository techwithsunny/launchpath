'use client';

import { createAuthClient } from 'better-auth/react';
import { useState } from 'react';

const authClient = createAuthClient();

export function SessionControls() {
  const [pending, setPending] = useState(false);

  async function signOut() {
    if (pending) return;
    setPending(true);
    try {
      await authClient.signOut();
      window.location.assign('/');
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      className="button button--secondary"
      disabled={pending}
      onClick={signOut}
      type="button"
    >
      {pending ? 'Signing out…' : 'Sign out'}
    </button>
  );
}
