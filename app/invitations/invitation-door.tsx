'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import {
  joinWithInvitation,
  lookAtInvitation,
  type InvitationAnswer,
} from './actions';

const KEEP = 'launchpath-invitation';

type View =
  InvitationAnswer | Readonly<{ state: 'checking' | 'no-link' | 'sign-in' }>;

export function InvitationDoor({ signedIn }: Readonly<{ signedIn: boolean }>) {
  const [view, setView] = useState<View>({ state: 'checking' });
  const [pending, setPending] = useState(false);
  const token = useRef<string | null>(null);

  useEffect(() => {
    let current = true;
    async function open() {
      const fromLink = window.location.hash.slice(1);
      if (fromLink) {
        window.history.replaceState(null, '', window.location.pathname);
      }
      token.current =
        fromLink || (token.current ?? sessionStorage.getItem(KEEP));
      // The tab keeps the link only while someone signs in to use it.
      if (token.current && !signedIn)
        sessionStorage.setItem(KEEP, token.current);
      else sessionStorage.removeItem(KEEP);
      const next: View = !token.current
        ? { state: 'no-link' }
        : signedIn
          ? await lookAtInvitation(token.current)
          : { state: 'sign-in' };
      if (current) setView(next);
    }
    void open();
    return () => {
      current = false;
    };
  }, [signedIn]);

  async function join() {
    setPending(true);
    const answer = await joinWithInvitation(token.current ?? '');
    if (answer.state === 'joined') {
      window.location.assign(`/workspaces/${answer.workspaceSlug}`);
      return;
    }
    setView(answer);
    setPending(false);
  }

  return (
    <div aria-live="polite">
      {view.state === 'checking' ? <p>Checking the link.</p> : null}
      {view.state === 'no-link' ? (
        <p>Open the full link you were sent. This page needs all of it.</p>
      ) : null}
      {view.state === 'refused' ? <p>{view.message}</p> : null}
      {view.state === 'sign-in' ? (
        <>
          <p>Sign in or create an account first. Your link is kept.</p>
          <Link
            className="button button--primary"
            href="/auth/sign-in?returnTo=/invitations"
          >
            Continue
          </Link>
        </>
      ) : null}
      {view.state === 'invited' ? (
        <>
          <p>
            You are invited to {view.workspaceName} as {view.role}. The owner
            will see your name.
          </p>
          <button
            className="button button--primary"
            disabled={pending}
            onClick={join}
            type="button"
          >
            {pending ? 'Joining' : 'Join workspace'}
          </button>
        </>
      ) : null}
    </div>
  );
}
