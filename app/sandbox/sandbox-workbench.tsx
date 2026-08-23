'use client';

import { useEffect, useState } from 'react';

import {
  sandboxExpiryNotice,
  type SandboxMutation,
  type SandboxSource,
} from '../../domain/demo-sandbox';
import type { SandboxSession } from '../../modules/sandbox/service';

type SessionPayload = { session: SandboxSession };

async function readPayload(response: Response): Promise<SessionPayload> {
  const body = (await response.json()) as SessionPayload & { error?: string };
  if (!response.ok) throw new Error(body.error ?? 'Sandbox request failed.');
  return body;
}

export function SandboxWorkbench() {
  const [source, setSource] = useState<SandboxSource>('juniper-metrics');
  const [session, setSession] = useState<SandboxSession | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch('/api/demo-sandboxes/current')
      .then(async (response) => {
        if (response.status === 404) return;
        setSession((await readPayload(response)).session);
      })
      .catch(() => setError('An existing sandbox could not be restored.'));
  }, []);

  async function request(path: string, init: RequestInit) {
    setBusy(true);
    setError(null);
    try {
      setSession((await readPayload(await fetch(path, init))).session);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Request failed.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    await request('/api/demo-sandboxes', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ source }),
    });
  }

  async function mutate(mutation: SandboxMutation) {
    await request('/api/demo-sandboxes/current', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(mutation),
    });
  }

  async function deleteSession() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/demo-sandboxes/current', {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Delete failed.');
      setSession(null);
    } catch {
      setError('The sandbox could not be deleted.');
    } finally {
      setBusy(false);
    }
  }

  if (session === null)
    return (
      <section
        className="sandbox-launch"
        aria-labelledby="sandbox-launch-title"
      >
        <div>
          <p className="eyebrow">Anonymous disposable sandbox</p>
          <h1 id="sandbox-launch-title">A safe copy, gone tomorrow.</h1>
          <p className="sandbox-lede">
            Change three release signals and watch deterministic readiness
            react. The canonical fictional seeds remain untouched.
          </p>
        </div>
        <div
          className="sandbox-source-grid"
          role="radiogroup"
          aria-label="Seed project"
        >
          {(['juniper-metrics', 'northstar-freight'] as const).map((value) => (
            <button
              className={
                source === value ? 'sandbox-source selected' : 'sandbox-source'
              }
              key={value}
              onClick={() => setSource(value)}
              role="radio"
              aria-checked={source === value}
              type="button"
            >
              <span>
                {value === 'juniper-metrics'
                  ? 'Juniper Metrics'
                  : 'Northstar Freight'}
              </span>
              <small>
                {value === 'juniper-metrics'
                  ? 'Start ready at 91'
                  : 'Start gated at 59'}
              </small>
            </button>
          ))}
        </div>
        <button
          className="primary-button sandbox-create"
          disabled={busy}
          onClick={create}
          type="button"
        >
          {busy ? 'Creating isolated copy…' : 'Create my 24-hour copy'}
        </button>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <p className="fictional-notice">
          Demo only. Do not enter production, personal, regulated, or
          confidential data.
        </p>
      </section>
    );

  const { snapshot } = session;
  const expiryNotice = sandboxExpiryNotice(
    new Date(session.expiresAt),
    new Date(),
  );
  return (
    <section className="sandbox-session" aria-labelledby="sandbox-title">
      <div className="sandbox-banner" role="status">
        <strong>Disposable demo copy</strong>
        <span>
          {expiryNotice === 'expires-soon' ? 'Expires soon · ' : 'Expires '}
          {new Date(session.expiresAt).toLocaleString()}
        </span>
        <span>Canonical seed unchanged</span>
      </div>
      <header className="sandbox-session-header">
        <div>
          <p className="eyebrow">Revision {snapshot.revision}</p>
          <h1 id="sandbox-title">{snapshot.projectName}</h1>
          <p>{snapshot.productName}</p>
        </div>
        <div
          className="sandbox-score"
          aria-label={`Readiness ${snapshot.readiness.finalScore}`}
        >
          <small>Readiness</small>
          <strong>{snapshot.readiness.finalScore}</strong>
          <span>{snapshot.readiness.activeGateCount} active gates</span>
        </div>
      </header>
      <div className="sandbox-controls">
        <SandboxControl
          label="Mapping preview"
          value={snapshot.mappingOutcome}
          actionLabel={
            snapshot.mappingOutcome === 'pass'
              ? 'Introduce failure'
              : 'Resolve mapping'
          }
          disabled={busy}
          onChange={() =>
            mutate({
              kind: 'mapping',
              outcome: snapshot.mappingOutcome === 'pass' ? 'fail' : 'pass',
            })
          }
        />
        <SandboxControl
          label="UAT outcome"
          value={snapshot.uatOutcome}
          actionLabel={
            snapshot.uatOutcome === 'pass'
              ? 'Fail critical case'
              : 'Pass retest'
          }
          disabled={busy}
          onChange={() =>
            mutate({
              kind: 'uat',
              outcome: snapshot.uatOutcome === 'pass' ? 'fail' : 'pass',
            })
          }
        />
        <SandboxControl
          label="Release risk"
          value={snapshot.riskOutcome}
          actionLabel={
            snapshot.riskOutcome === 'accepted'
              ? 'Reopen risk'
              : 'Accept mitigation'
          }
          disabled={busy}
          onChange={() =>
            mutate({
              kind: 'risk',
              outcome:
                snapshot.riskOutcome === 'accepted' ? 'open' : 'accepted',
            })
          }
        />
      </div>
      <div className="sandbox-audit">
        <p className="eyebrow">Session trace</p>
        <ol>
          {snapshot.audit.map((event, index) => (
            <li key={`${event.occurredAt}-${index}`}>
              <strong>{event.action}</strong>
              <span>{event.summary}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="sandbox-actions">
        <button
          disabled={busy}
          onClick={() =>
            request('/api/demo-sandboxes/current/reset', { method: 'POST' })
          }
          type="button"
        >
          Reset this copy
        </button>
        <button disabled={busy} onClick={deleteSession} type="button">
          Delete now
        </button>
      </div>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}

function SandboxControl(
  props: Readonly<{
    label: string;
    value: string;
    actionLabel: string;
    disabled: boolean;
    onChange: () => void;
  }>,
) {
  return (
    <article className="sandbox-control">
      <div>
        <small>{props.label}</small>
        <strong>{props.value}</strong>
      </div>
      <button disabled={props.disabled} onClick={props.onChange} type="button">
        {props.actionLabel}
      </button>
    </article>
  );
}
