import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  openWorkspace: vi.fn(),
  revalidatePath: vi.fn(),
  findBySlug: vi.fn(),
  run: vi.fn(),
  close: vi.fn(),
  readHandover: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/adapters/workspaces/authorized-runtime', () => ({
  openAuthorizedWorkspace: mocks.openWorkspace,
}));
vi.mock('@/db/repositories/private-project-repository', () => ({
  PostgresPrivateProjectRepository: class {
    findBySlug = mocks.findBySlug;
  },
}));
vi.mock('@/db/assurance', async (original) => ({
  ...(await original<object>()),
  runAssuranceCommand: mocks.run,
}));
vi.mock(
  '../../app/workspaces/[workspaceSlug]/projects/[projectSlug]/handover/[version]/read-handover',
  () => ({ handoverLimits: 'Fictional.', readHandover: mocks.readHandover }),
);

import { assuranceAction } from '../../app/workspaces/[workspaceSlug]/projects/[projectSlug]/assurance/actions';
import { GET } from '../../app/workspaces/[workspaceSlug]/projects/[projectSlug]/handover/[version]/csv/route';

function form(intent: string, extra: readonly [string, string][] = []) {
  const data = new FormData();
  for (const [key, value] of [
    ['workspaceSlug', 'fictional'],
    ['projectSlug', 'intake'],
    ['intent', intent],
    ...extra,
  ] as const)
    data.append(key, value);
  return data;
}
const send = (data: FormData) => assuranceAction({ status: 'idle' }, data);
const refused = {
  status: 'error',
  message: 'This change is not available to you.',
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.openWorkspace.mockResolvedValue({
    state: 'authenticated',
    database: {},
    workspace: { id: 'workspace_one', role: 'contributor' },
    user: { id: 'user_one' },
    close: mocks.close,
  });
  mocks.findBySlug.mockResolvedValue({ id: 'project_one' });
  mocks.run.mockResolvedValue({ ok: true, message: 'Saved.' });
});

describe('assurance form action', () => {
  it('ignores an action that does not exist, without opening a workspace', async () => {
    expect(await send(form('constructor'))).toEqual(refused);
    expect(mocks.openWorkspace).not.toHaveBeenCalled();
  });

  it.each(['anonymous', 'forbidden', 'unavailable'])(
    'writes nothing when access is %s',
    async (state) => {
      mocks.openWorkspace.mockResolvedValue({ state });
      expect(await send(form('risk.save'))).toEqual(refused);
      expect(mocks.run).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['risk.save', 'assurance:edit'],
    ['golive.decide', 'assurance:approve'],
    ['signoff.record', 'assurance:view'],
  ])('asks for the permission %s needs', async (intent, permission) => {
    await send(form(intent));
    expect(mocks.openWorkspace).toHaveBeenCalledWith('fictional', permission);
  });

  it('looks the project up inside the workspace the member belongs to', async () => {
    mocks.findBySlug.mockResolvedValue(null);
    expect(await send(form('risk.save'))).toEqual(refused);
    expect(mocks.findBySlug).toHaveBeenCalledWith('workspace_one', 'intake');
    expect(mocks.run).not.toHaveBeenCalled();
    expect(mocks.close).toHaveBeenCalledOnce();
  });

  it('takes the workspace, project, and person from the session, never the form', async () => {
    expect(
      await send(
        form('risk.save', [
          ['title', 'Late sign-off'],
          ['requirementIds[]', 'one'],
          ['requirementIds[]', 'two'],
          ['actorUserId', 'someone_else'],
        ]),
      ),
    ).toEqual({ status: 'success', message: 'Saved.' });
    expect(mocks.run.mock.calls[0]!.slice(1)).toEqual([
      {
        workspaceId: 'workspace_one',
        projectId: 'project_one',
        actorUserId: 'user_one',
      },
      'risk.save',
      {
        title: 'Late sign-off',
        requirementIds: ['one', 'two'],
        actorUserId: 'someone_else',
      },
    ]);
  });

  it('answers a database failure without leaking it, and closes the connection', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    mocks.run.mockRejectedValue(new Error('password=hunter2 at db.internal'));
    expect(await send(form('risk.save'))).toEqual({
      status: 'error',
      message: 'This could not be saved just now. Try again in a moment.',
    });
    expect(log).toHaveBeenCalledOnce();
    expect(String(log.mock.calls[0]![0])).not.toContain('hunter2');
    expect(mocks.close).toHaveBeenCalledOnce();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});

describe('handover download', () => {
  const download = (userId: string, verified = true) => {
    mocks.readHandover.mockResolvedValue({
      userId,
      value: {
        versionNumber: 1,
        issuedAt: new Date('2026-12-26T09:00:00.000Z'),
        rows: [
          { section: 'Risks', item: '=1+1', value: 'open', version: 'v1' },
        ],
        verified,
      },
    });
    return GET(new Request('https://example.invalid'), {
      params: Promise.resolve({
        workspaceSlug: 'fictional',
        projectSlug: 'intake',
        version: '1',
      }),
    });
  };

  it('is never cached and cannot start a spreadsheet formula', async () => {
    const response = await download('reader');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.text()).not.toMatch(/(^|,|")=1\+1/m);
  });

  it('refuses a copy that fails its integrity check', async () => {
    expect((await download('checker', false)).status).toBe(409);
  });

  it('stops one person after 30 downloads in a minute, and nobody else', async () => {
    for (let count = 0; count < 30; count += 1)
      expect((await download('busy')).status).toBe(200);
    const stopped = await download('busy');
    expect(stopped.status).toBe(429);
    expect(stopped.headers.get('retry-after')).toMatch(/^\d+$/);
    expect((await download('someone')).status).toBe(200);
  });
});
