import { expect, test, type Route } from '@playwright/test';

import {
  cloneSandboxSource,
  mutateSandbox,
  type SandboxMutation,
  type SandboxSnapshot,
  type SandboxSource,
} from '../../domain/demo-sandbox';

type MockSession = {
  id: string;
  tokenDigest: string;
  source: SandboxSource;
  snapshot: SandboxSnapshot;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
};

test('disposable sandbox changes readiness, preserves its trace, resets, and deletes', async ({
  page,
}) => {
  const createdAt = '2026-08-25T08:00:00.000Z';
  const expiresAt = '2026-08-26T08:00:00.000Z';
  const canonical = cloneSandboxSource('juniper-metrics', createdAt);
  let session: MockSession | null = null;
  let eventMinute = 0;

  function nextEventTime() {
    eventMinute += 1;
    return `2026-08-25T08:${String(eventMinute).padStart(2, '0')}:00.000Z`;
  }

  async function respond(route: Route) {
    const request = route.request();
    const path = new URL(request.url()).pathname;

    if (path === '/api/demo-sandboxes/current' && request.method() === 'GET') {
      if (session === null) {
        await route.fulfill({
          status: 404,
          json: { error: 'No active sandbox.' },
        });
        return;
      }
      await route.fulfill({ json: { session } });
      return;
    }

    if (path === '/api/demo-sandboxes' && request.method() === 'POST') {
      const { source } = request.postDataJSON() as { source: SandboxSource };
      session = {
        id: 'browser-session-01',
        tokenDigest: 'opaque-browser-token-digest',
        source,
        snapshot: cloneSandboxSource(source, createdAt),
        expiresAt,
        createdAt,
        updatedAt: createdAt,
      };
      await route.fulfill({ status: 201, json: { session } });
      return;
    }

    if (
      path === '/api/demo-sandboxes/current' &&
      request.method() === 'PATCH'
    ) {
      if (session === null) {
        await route.fulfill({
          status: 404,
          json: { error: 'Missing sandbox.' },
        });
        return;
      }
      const updatedAt = nextEventTime();
      session = {
        ...session,
        snapshot: mutateSandbox(
          session.snapshot,
          request.postDataJSON() as SandboxMutation,
          updatedAt,
        ),
        updatedAt,
      };
      await route.fulfill({ json: { session } });
      return;
    }

    if (
      path === '/api/demo-sandboxes/current/reset' &&
      request.method() === 'POST'
    ) {
      if (session === null) {
        await route.fulfill({
          status: 404,
          json: { error: 'Missing sandbox.' },
        });
        return;
      }
      const updatedAt = nextEventTime();
      session = {
        ...session,
        snapshot: cloneSandboxSource(session.source, updatedAt),
        updatedAt,
      };
      await route.fulfill({ json: { session } });
      return;
    }

    if (
      path === '/api/demo-sandboxes/current' &&
      request.method() === 'DELETE'
    ) {
      session = null;
      await route.fulfill({ status: 204, body: '' });
      return;
    }

    await route.continue();
  }

  await page.route('**/api/demo-sandboxes**', respond);
  await page.goto('/sandbox');
  await expect(
    page.getByRole('heading', { name: 'A safe copy, gone tomorrow.' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Create my 24-hour copy' }).click();
  await expect(
    page.getByRole('heading', { name: 'Juniper Metrics' }),
  ).toBeVisible();
  await expect(page.getByLabel('Readiness 91')).toBeVisible();

  await page.getByRole('button', { name: 'Introduce failure' }).click();
  await expect(page.getByLabel('Readiness 59')).toBeVisible();
  await expect(page.getByText('sandbox.mapping.changed')).toBeVisible();

  await page.getByRole('button', { name: 'Fail critical case' }).click();
  await expect(page.getByText('Revision 3')).toBeVisible();
  await expect(page.getByText('sandbox.uat.changed')).toBeVisible();

  await page.getByRole('button', { name: 'Reopen risk' }).click();
  await expect(page.getByText('Revision 4')).toBeVisible();
  await expect(page.getByText('sandbox.risk.changed')).toBeVisible();
  expect(canonical).toMatchObject({
    revision: 1,
    mappingOutcome: 'pass',
    uatOutcome: 'pass',
    riskOutcome: 'accepted',
    readiness: { finalScore: 91 },
  });

  await page.getByRole('button', { name: 'Reset this copy' }).click();
  await expect(page.getByText('Revision 1')).toBeVisible();
  await expect(page.getByLabel('Readiness 91')).toBeVisible();

  await page.getByRole('button', { name: 'Delete now' }).click();
  await expect(
    page.getByRole('heading', { name: 'A safe copy, gone tomorrow.' }),
  ).toBeVisible();

  await page.goto('/projects/juniper-metrics/go-live');
  await expect(
    page.getByRole('heading', { level: 1, name: '91' }),
  ).toBeVisible();
  await expect(page.getByText('Final readiness score')).toBeVisible();
});
