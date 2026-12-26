import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  after: vi.fn(),
  values: vi.fn(),
  end: vi.fn(),
  createClient: vi.fn(),
  session: vi.fn(),
  findMembership: vi.fn(),
  closeRuntime: vi.fn(),
  expire: vi.fn(),
  cleanup: vi.fn(),
  closeSandbox: vi.fn(),
}));

vi.mock('next/server', async (original) => ({
  ...(await original<typeof import('next/server')>()),
  after: mocks.after,
}));
vi.mock('../../db/client', () => ({
  createDatabaseClient: mocks.createClient,
}));
vi.mock('../../adapters/auth/better-auth', () => ({
  resolveApplicationSession: mocks.session,
}));
vi.mock('../../adapters/auth/configuration', () => ({
  readAuthConfiguration: () => ({ databaseUrl: 'postgres://fictional' }),
}));
vi.mock('../../db/repositories/workspace-access-repository', () => ({
  PostgresWorkspaceAccessRepository: class {
    ensureApplicationUser = async () => ({ id: 'user' });
    findForUserBySlug = mocks.findMembership;
  },
}));
vi.mock('../../adapters/observability/retention', () => ({
  deleteExpiredRecords: mocks.expire,
}));
vi.mock('../../adapters/sandbox/runtime', () => ({
  createRuntimeSandboxService: () => ({
    service: { cleanup: mocks.cleanup },
    close: mocks.closeSandbox,
  }),
}));

import { GET as cleanUp } from '../../app/api/jobs/sandbox-cleanup/route';
import { onRequestError } from '../../instrumentation';
import {
  describeEvent,
  reportServerError,
  saveEvent,
} from '../../adapters/observability/telemetry';
import { openAuthorizedWorkspace } from '../../adapters/workspaces/authorized-runtime';
import { openWorkspaceRuntime } from '../../adapters/workspaces/runtime';

const event = { kind: 'server-error', route: '/', error: null } as const;

beforeEach(() => {
  vi.useFakeTimers();
  mocks.after.mockReset();
  vi.stubEnv('DATABASE_URL', 'postgres://fictional');
  mocks.values.mockResolvedValue(undefined);
  mocks.end.mockResolvedValue(undefined);
  mocks.createClient.mockReturnValue({
    db: {
      transaction: (work: (transaction: unknown) => Promise<unknown>) =>
        work({
          execute: async () => undefined,
          insert: () => ({ values: mocks.values }),
        }),
    },
    sql: { end: mocks.end },
    close: mocks.closeRuntime,
  });
  mocks.session.mockResolvedValue({
    state: 'authenticated',
    session: { principal: {} },
  });
  mocks.expire.mockResolvedValue(undefined);
  mocks.cleanup.mockResolvedValue(3);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('what an event can hold', () => {
  it('keeps a known class and a Next.js digest, and never the message', () => {
    const error = Object.assign(new TypeError('Jane could not open /secret'), {
      digest: '5550100123',
      query: 'select secret',
    });
    const event = { kind: 'server-error', route: '/[slug]', error } as const;
    expect(describeEvent(event).digest).toBeNull();
    expect(describeEvent({ ...event, digest: '1234567890@E394' })).toEqual({
      kind: 'server-error',
      route: '/[slug]',
      errorClass: 'TypeError',
      digest: '1234567890@E394',
      durationMs: null,
    });
  });

  it('drops anything that could be a person or a record', () => {
    for (const error of [{ name: 'ExamplePerson' }, null, 'text', undefined])
      expect(
        describeEvent({
          kind: 'server-error',
          route: '/projects/fictional@example.test',
          error,
          digest: 'FictionalNote123',
        }),
      ).toMatchObject({ route: 'unknown', errorClass: 'Other', digest: null });
  });
});

describe('saving an event', () => {
  it('waits until the response has gone', () => {
    expect(reportServerError('/', null)).toBe(true);
    expect(mocks.after).toHaveBeenCalledTimes(1);
    expect(mocks.createClient).not.toHaveBeenCalled();
    mocks.after.mockImplementation(() => {
      throw new Error('outside a request');
    });
    expect(reportServerError('/', null)).toBe(false);
  });

  it('is saved at once when Next.js reports outside a request', async () => {
    const report = () =>
      onRequestError(
        new Error('down'),
        {} as never,
        {
          routePath: '/[slug]',
        } as never,
      );
    await report();
    expect(mocks.values).not.toHaveBeenCalled();
    mocks.after.mockImplementation(() => {
      throw new Error('outside a request');
    });
    await report();
    expect(mocks.values).toHaveBeenCalledTimes(1);
  });

  it('gives up on a stuck or failing database, and always disconnects', async () => {
    mocks.values.mockRejectedValueOnce(new Error('down'));
    await expect(saveEvent(event)).resolves.toBeUndefined();
    mocks.values.mockReturnValueOnce(new Promise(() => {}));
    const stuck = saveEvent(event);
    await vi.advanceTimersByTimeAsync(3_500);
    await expect(stuck).resolves.toBeUndefined();
    expect(mocks.end).toHaveBeenCalledTimes(2);
    expect(mocks.end).toHaveBeenCalledWith({ timeout: 1 });
    mocks.createClient.mockImplementation(() => {
      throw new Error('not an address');
    });
    await expect(saveEvent(event)).resolves.toBeUndefined();
  });

  it('stops at sixty a minute without letting slow requests hide errors', async () => {
    vi.setSystemTime(new Date('2030-01-01T00:00:00.000Z'));
    for (let index = 0; index < 70; index += 1)
      await saveEvent({ kind: 'slow-operation', route: '/', durationMs: 2500 });
    expect(mocks.values).toHaveBeenCalledTimes(60);
    await saveEvent(event);
    expect(mocks.values).toHaveBeenCalledTimes(61);
  });
});

describe('a private request', () => {
  it('is reported only when it was slow', async () => {
    for (const [wait, reports] of [
      [1_999, 0],
      [2_000, 1],
    ] as const) {
      const runtime = await openWorkspaceRuntime('account.page');
      vi.advanceTimersByTime(wait);
      if (runtime.state === 'authenticated') await runtime.close();
      expect(mocks.after).toHaveBeenCalledTimes(reports);
    }
  });

  it('disconnects when the membership lookup fails', async () => {
    mocks.findMembership.mockRejectedValue(new Error('down'));
    await expect(
      openAuthorizedWorkspace('fictional', 'workspace:view'),
    ).rejects.toThrow('down');
    expect(mocks.closeRuntime).toHaveBeenCalledTimes(1);
  });
});

describe('the daily clean-up', () => {
  const run = async () => {
    vi.stubEnv('CRON_SECRET', 'fictional-cron-secret');
    const response = await cleanUp(
      new NextRequest('https://launchpath.test/api/jobs/sandbox-cleanup', {
        headers: { authorization: 'Bearer fictional-cron-secret' },
      }),
    );
    return [response.status, await response.json()];
  };

  it('finishes both parts, whichever one fails', async () => {
    expect(await run()).toEqual([
      200,
      { status: 'complete', deleted: 3, expiredRecords: 'complete' },
    ]);
    mocks.expire.mockRejectedValueOnce(new Error('down'));
    expect(await run()).toEqual([
      503,
      { status: 'attention-required', deleted: 3, expiredRecords: 'failed' },
    ]);
    mocks.cleanup.mockRejectedValueOnce(new Error('down'));
    expect(await run()).toMatchObject([503, { expiredRecords: 'complete' }]);
    // A blocked delete holds the answer back, not the sandbox clean-up.
    let release = () => {};
    mocks.expire.mockReturnValueOnce(
      new Promise<void>((resolve) => (release = resolve)),
    );
    const blocked = run();
    await vi.advanceTimersByTimeAsync(0);
    expect(mocks.cleanup).toHaveBeenCalledTimes(4);
    release();
    expect(await blocked).toMatchObject([200, { deleted: 3 }]);
    expect(mocks.after).toHaveBeenCalledTimes(2);
  });
});
