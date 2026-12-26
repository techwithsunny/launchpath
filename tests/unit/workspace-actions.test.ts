import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  openWorkspace: vi.fn(),
  openRuntime: vi.fn(),
  runAccess: vi.fn(),
  deleteAccount: vi.fn(),
  verifyPassword: vi.fn(),
  consume: vi.fn(),
  close: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`redirect ${path}`);
  },
}));
vi.mock('@/adapters/workspaces/authorized-runtime', () => ({
  openAuthorizedWorkspace: mocks.openWorkspace,
}));
vi.mock('@/adapters/workspaces/runtime', () => ({
  openWorkspaceRuntime: mocks.openRuntime,
}));
vi.mock('@/adapters/auth/better-auth', () => ({
  getConfiguredAuth: () => ({ api: { verifyPassword: mocks.verifyPassword } }),
}));
vi.mock('@/db/repositories/demo-sandbox-repository', () => ({
  PostgresDemoSandboxRateLimiter: class {
    consume = mocks.consume;
  },
}));
vi.mock('@/db/workspaces/access', () => ({
  runAccessCommand: mocks.runAccess,
  deleteAccount: mocks.deleteAccount,
}));

import { deleteAccountAction } from '../../app/account/actions';
import { settingsAction } from '../../app/workspaces/[workspaceSlug]/settings/actions';

const idle = { status: 'idle' } as const;
function form(fields: Readonly<Record<string, string>>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.append(name, value);
  return data;
}

beforeEach(() => {
  vi.resetAllMocks();
  const runtime = {
    state: 'authenticated',
    database: {},
    user: { id: 'user_one' },
    close: mocks.close,
  };
  mocks.openRuntime.mockResolvedValue(runtime);
  mocks.openWorkspace.mockResolvedValue({
    ...runtime,
    workspace: { id: 'workspace_one' },
  });
  mocks.runAccess.mockResolvedValue({ ok: true, message: 'Saved.' });
  mocks.deleteAccount.mockResolvedValue({ ok: true, message: 'Gone.' });
  mocks.verifyPassword.mockResolvedValue({ status: true });
  mocks.consume.mockResolvedValue(true);
});

describe('workspace settings action', () => {
  const change = form({ workspaceSlug: 'one', intent: 'member.role' });

  it('asks for the owner permission and writes nothing without it', async () => {
    mocks.openWorkspace.mockResolvedValue({ state: 'forbidden' });
    expect(await settingsAction(idle, change)).toMatchObject({
      status: 'error',
    });
    expect(mocks.openWorkspace).toHaveBeenCalledWith(
      'one',
      'workspace:manage-members',
    );
    expect(mocks.runAccess).not.toHaveBeenCalled();
  });

  it('sends someone who gave up access back to their workspaces', async () => {
    mocks.runAccess.mockResolvedValue({ ok: true, message: '', left: true });
    await expect(settingsAction(idle, change)).rejects.toThrow(
      'redirect /workspaces',
    );
    expect(mocks.close).toHaveBeenCalledOnce();
  });

  it('reports a failed save without its cause', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    mocks.runAccess.mockRejectedValue(new Error('secret host name'));
    const answer = await settingsAction(idle, change);
    expect(answer.status).toBe('error');
    expect(JSON.stringify(answer)).not.toContain('secret');
    expect(mocks.close).toHaveBeenCalledOnce();
  });
});

describe('account deletion action', () => {
  const sure = { password: 'fictional', understood: 'on' };

  it('needs the tick and the right password', async () => {
    expect(
      await deleteAccountAction(idle, form({ password: 'fictional' })),
    ).toMatchObject({ status: 'error' });
    mocks.verifyPassword.mockRejectedValue(new Error('no'));
    expect(await deleteAccountAction(idle, form(sure))).toMatchObject({
      status: 'error',
      message: 'That password is not right.',
    });
    expect(mocks.deleteAccount).not.toHaveBeenCalled();
  });

  it('does not even check the password once the tries are used up', async () => {
    mocks.consume.mockResolvedValue(false);
    expect((await deleteAccountAction(idle, form(sure))).message).toMatch(
      /Too many tries/,
    );
    expect(mocks.verifyPassword).not.toHaveBeenCalled();
    expect(mocks.deleteAccount).not.toHaveBeenCalled();
  });

  it('deletes only the signed-in person', async () => {
    expect(await deleteAccountAction(idle, form(sure))).toMatchObject({
      status: 'success',
    });
    expect(mocks.deleteAccount).toHaveBeenCalledWith(
      expect.anything(),
      'user_one',
    );
  });
});
