import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from '@testcontainers/postgresql';
import { and, count, eq, sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  deleteOldEvents,
  insertEvent,
  type OperationalEvent,
  withDeadline,
} from '../../adapters/observability/telemetry';
import { createDatabaseClient, type DatabaseClient } from '../../db/client';
import { PostgresDemoSandboxRateLimiter } from '../../db/repositories/demo-sandbox-repository';
import { PostgresWorkspaceAccessRepository } from '../../db/repositories/workspace-access-repository';
import {
  authUsers,
  notifications,
  operationalEvents,
  users,
  workspaceAccessEvents,
  workspaceInvitations,
  workspaceMemberships,
  workspaces,
} from '../../db/schema';
import {
  acceptInvitation,
  deleteAccount,
  loadWorkspaceSettings,
  readInvitation,
  runAccessCommand,
} from '../../db/workspaces/access';
import { confirmMember } from '../../db/workspaces/active-member';
import {
  addNotices,
  deleteOldNotices,
  loadNotices,
  markNoticesRead,
} from '../../db/workspaces/notices';
import {
  entityId,
  isoTimestamp,
  principalId,
  workspaceId,
} from '../../domain/contracts';
import { deterministicId } from '../../domain/determinism';
import { OPEN_INVITATION_LIMIT } from '../../domain/workspace-access';
import type { WorkspaceRole } from '../../domain/workspace-permissions';

const POSTGRES_IMAGE =
  'postgres:18.6-alpine3.24@sha256:432b3b824c0769275ec9b0947736ef8b376d6997bcaa9de29818f613819c2feb';

const DAY = 24 * 60 * 60 * 1000;

describe.sequential('workspace access', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let client: DatabaseClient | undefined;
  let round = 0;
  let workspace = workspaceId('access_0');
  let now = new Date('2026-12-01T09:00:00.000Z');
  const clock = () => now;
  const db = () => client!.db;
  const authSubject = (name: string) => `auth_${round}_${name}`;
  const person = (name: string) =>
    deterministicId<'user'>('user', authSubject(name));

  async function addPerson(name: string, role?: WorkspaceRole) {
    const id = person(name);
    await db()
      .insert(authUsers)
      .values({
        id: authSubject(name),
        name,
        email: `${name}-${round}@example.test`,
        createdAt: now,
        updatedAt: now,
      });
    await db()
      .insert(users)
      .values({ id, authSubject: authSubject(name), displayName: name });
    if (role)
      await db()
        .insert(workspaceMemberships)
        .values({
          id: `member_${round}_${name}`,
          workspaceId: workspace,
          userId: id,
          role,
        });
  }
  const run = (actor: string, action: string, input: unknown = {}) =>
    runAccessCommand(
      db(),
      { workspaceId: workspace, actorUserId: person(actor) },
      action,
      input,
      clock,
    );
  const member = async (name: string) => {
    const [row] = await db()
      .select()
      .from(workspaceMemberships)
      .where(
        and(
          eq(workspaceMemberships.workspaceId, workspace),
          eq(workspaceMemberships.userId, person(name)),
        ),
      );
    return row;
  };
  const about = async (name: string) => {
    const row = (await member(name))!;
    return { memberId: row.id, expectedVersion: row.version };
  };
  const logSize = async () =>
    (
      await db()
        .select({ total: count() })
        .from(workspaceAccessEvents)
        .where(eq(workspaceAccessEvents.workspaceId, workspace))
    )[0]!.total;
  const invite = async (role: WorkspaceRole = 'contributor') => {
    const result = await run('owner', 'invitation.create', { role });
    expect(result).toMatchObject({ ok: true });
    return result.token!;
  };
  const accept = (name: string, token: string) =>
    acceptInvitation(db(), person(name), token, clock);

  beforeAll(async () => {
    container = await new PostgreSqlContainer(POSTGRES_IMAGE)
      .withDatabase('launchpath_test')
      .withUsername('launchpath_test')
      .withPassword('synthetic_test_only')
      .start();
    client = createDatabaseClient(container.getConnectionUri());
    await migrate(client.db, { migrationsFolder: 'db/migrations' });
  }, 120_000);

  afterAll(async () => {
    await client?.close();
    await container?.stop();
  });

  beforeEach(async () => {
    round += 1;
    now = new Date('2026-12-01T09:00:00.000Z');
    workspace = workspaceId(`access_${round}`);
    await db()
      .insert(workspaces)
      .values({
        id: workspace,
        slug: `access-${round}`,
        name: `Fictional Access ${round}`,
      });
    await addPerson('owner', 'owner');
    await addPerson('viewer', 'viewer');
    await addPerson('guest');
  });

  it('lets one person in with one link and stores only its hash', async () => {
    const token = await invite();
    const stored = await db()
      .select()
      .from(workspaceInvitations)
      .where(eq(workspaceInvitations.workspaceId, workspace));
    expect(JSON.stringify(stored)).not.toContain(token);
    expect(await readInvitation(db(), token, now)).toEqual({
      workspaceName: `Fictional Access ${round}`,
      role: 'contributor',
    });

    expect(await accept('guest', token)).toMatchObject({
      ok: true,
      workspaceSlug: `access-${round}`,
    });
    expect(await member('guest')).toMatchObject({
      role: 'contributor',
      status: 'active',
    });
    await addPerson('late');
    expect(await accept('late', token)).toMatchObject({ ok: false });
    expect(await member('late')).toBeUndefined();
  });

  it('refuses expired, withdrawn and altered links with the same words', async () => {
    const expired = await invite();
    const withdrawn = await invite();
    const { invitations } = await loadWorkspaceSettings(db(), workspace, now);
    expect(invitations).toHaveLength(2);
    const [row] = await db()
      .select({ id: workspaceInvitations.id })
      .from(workspaceInvitations)
      .where(
        and(
          eq(workspaceInvitations.workspaceId, workspace),
          sql`${workspaceInvitations.tokenDigest} = 'sha256:' || encode(sha256(convert_to(${withdrawn}, 'UTF8')), 'hex')`,
        ),
      );
    expect(
      await run('owner', 'invitation.withdraw', { invitationId: row!.id }),
    ).toMatchObject({ ok: true });
    now = new Date(now.getTime() + 1);
    const answers = [
      await accept('guest', withdrawn),
      await accept(
        'guest',
        `${expired[0] === 'A' ? 'B' : 'A'}${expired.slice(1)}`,
      ),
      await accept('guest', 'short'),
    ];
    now = new Date(now.getTime() + 7 * DAY);
    answers.push(await accept('guest', expired));
    expect(new Set(answers.map(({ message }) => message)).size).toBe(1);
    expect(answers.every(({ ok }) => !ok)).toBe(true);
    expect(await readInvitation(db(), expired, now)).toBeNull();
    expect(await member('guest')).toBeUndefined();
  });

  it('gives a contested link to exactly one person', async () => {
    const token = await invite();
    await addPerson('rival');
    const results = await Promise.all([
      accept('guest', token),
      accept('rival', token),
    ]);
    expect(results.filter(({ ok }) => ok)).toHaveLength(1);
    const joined = [await member('guest'), await member('rival')];
    expect(joined.filter(Boolean)).toHaveLength(1);
  });

  it('holds the limit on open links when several are made at once', async () => {
    for (let made = 1; made < OPEN_INVITATION_LIMIT; made += 1) await invite();
    const results = await Promise.all(
      [1, 2, 3, 4].map(() =>
        run('owner', 'invitation.create', { role: 'viewer' }),
      ),
    );
    expect(results.filter(({ ok }) => ok)).toHaveLength(1);
  });

  it('does not change or revive someone who is already a member', async () => {
    const token = await invite('implementation-lead');
    expect(await accept('viewer', token)).toMatchObject({ ok: false });
    expect(await member('viewer')).toMatchObject({ role: 'viewer' });
    await run('owner', 'member.suspend', await about('viewer'));
    expect(await accept('viewer', token)).toMatchObject({ ok: false });
    expect(await member('viewer')).toMatchObject({ status: 'suspended' });
    // The refusals did not use the link up.
    expect(await accept('guest', token)).toMatchObject({ ok: true });
  });

  it('allows only active owners of this workspace, and logs nothing else', async () => {
    const before = await logSize();
    const target = await about('owner');
    for (const actor of ['viewer', 'guest'])
      expect(
        await run(actor, 'member.role', { ...target, role: 'viewer' }),
      ).toEqual({ ok: false, message: 'This change is not available.' });
    expect(
      await run('owner', 'invitation.create', { role: 'owner' }),
    ).toMatchObject({ ok: false });
    expect(await run('owner', 'toString')).toMatchObject({ ok: false });
    expect(await logSize()).toBe(before);

    // A member of another workspace cannot be reached from this one.
    await db()
      .insert(workspaces)
      .values({ id: `other_${round}`, slug: `other-${round}`, name: 'Other' });
    await db()
      .insert(workspaceMemberships)
      .values({
        id: `other_member_${round}`,
        workspaceId: `other_${round}`,
        userId: person('guest'),
        role: 'owner',
      });
    expect(
      await run('owner', 'member.remove', {
        memberId: `other_member_${round}`,
        expectedVersion: 1,
      }),
    ).toMatchObject({ ok: false });
  });

  it('always keeps one active owner, even when two owners leave at once', async () => {
    const alone = await about('owner');
    for (const [action, extra] of [
      ['member.role', { role: 'viewer' }],
      ['member.suspend', {}],
      ['member.remove', {}],
    ] as const)
      expect(
        (await run('owner', action, { ...alone, ...extra })).message,
      ).toMatch(/needs an active owner/);

    await addPerson('second', 'owner');
    const [mine, theirs] = [await about('owner'), await about('second')];
    const results = await Promise.all([
      run('owner', 'member.role', { ...mine, role: 'viewer' }),
      run('second', 'member.role', { ...theirs, role: 'viewer' }),
    ]);
    expect(results.filter(({ ok }) => ok)).toHaveLength(1);
    const { members } = await loadWorkspaceSettings(db(), workspace, now);
    expect(members.filter(({ role }) => role === 'owner')).toHaveLength(1);
  });

  it('refuses a change made on an out-of-date page', async () => {
    const stale = await about('viewer');
    await run('owner', 'member.role', { ...stale, role: 'contributor' });
    expect(
      await run('owner', 'member.role', {
        ...stale,
        role: 'implementation-lead',
      }),
    ).toMatchObject({ ok: false });
    expect(await member('viewer')).toMatchObject({ role: 'contributor' });
  });

  it('withdraws the links of someone who stops being an owner', async () => {
    const token = await invite();
    await addPerson('second', 'owner');
    expect(
      await run('second', 'member.role', {
        ...(await about('owner')),
        role: 'viewer',
      }),
    ).toMatchObject({ ok: true });
    expect(await accept('guest', token)).toMatchObject({ ok: false });
  });

  it('shows notices only to the active member they are for', async () => {
    const reader = (name: string) => ({
      workspaceId: workspace,
      userId: person(name),
    });
    await run('owner', 'member.role', {
      ...(await about('viewer')),
      role: 'contributor',
    });
    expect(await loadNotices(db(), reader('viewer'), now)).toMatchObject([
      { text: 'Your role is now contributor.', unread: true, path: null },
    ]);
    expect(await loadNotices(db(), reader('owner'), now)).toEqual([]);

    const shown = (await loadNotices(db(), reader('viewer'), now)).map(
      ({ id }) => id,
    );
    await markNoticesRead(db(), reader('owner'), shown, now);
    await markNoticesRead(db(), reader('viewer'), [], now);
    expect((await loadNotices(db(), reader('viewer'), now))[0]!.unread).toBe(
      true,
    );
    await markNoticesRead(db(), reader('viewer'), shown, now);
    expect((await loadNotices(db(), reader('viewer'), now))[0]!.unread).toBe(
      false,
    );

    await run('owner', 'member.suspend', await about('viewer'));
    expect(await loadNotices(db(), reader('viewer'), now)).toEqual([]);
    await run('owner', 'member.remove', await about('viewer'));
    const left = await db()
      .select()
      .from(notifications)
      .where(eq(notifications.userId, person('viewer')));
    expect(left).toEqual([]);
  });

  it('deletes notices after ninety days', async () => {
    const reader = { workspaceId: workspace, userId: person('viewer') };
    const add = (at: Date) =>
      db().transaction((tx) =>
        addNotices(
          tx,
          { workspaceId: workspace, at },
          { kind: 'access-restored', userIds: [reader.userId] },
        ),
      );
    await add(new Date(now.getTime() - 91 * DAY));
    await add(new Date(now.getTime() - 89 * DAY));
    await deleteOldNotices(db(), now);
    expect(await loadNotices(db(), reader, now)).toHaveLength(1);
  });

  it('closes a workspace for everyone and keeps its records', async () => {
    const token = await invite();
    const name = `Fictional Access ${round}`;
    expect(
      await run('owner', 'workspace.close', { confirmName: 'wrong' }),
    ).toMatchObject({ ok: false });
    expect(
      await run('owner', 'workspace.close', { confirmName: name }),
    ).toMatchObject({ ok: true });
    const repository = new PostgresWorkspaceAccessRepository(db());
    for (const who of ['owner', 'viewer']) {
      expect(await repository.listForUser(person(who))).toEqual([]);
      expect(
        await repository.findForUserBySlug(person(who), `access-${round}`),
      ).toBeNull();
    }
    expect(await accept('guest', token)).toMatchObject({ ok: false });
    expect(
      await run('owner', 'workspace.rename', {
        name: 'Again',
        expectedVersion: 2,
      }),
    ).toMatchObject({ ok: false });
    expect(await logSize()).toBeGreaterThan(0);
  });

  it('refuses someone who joins while the workspace is closing', async () => {
    const token = await invite();
    let joining: ReturnType<typeof accept> | undefined;
    await db().transaction(async (tx) => {
      await tx
        .update(workspaces)
        .set({ closedAt: now })
        .where(eq(workspaces.id, workspace));
      await tx
        .update(workspaceMemberships)
        .set({ status: 'suspended' })
        .where(eq(workspaceMemberships.workspaceId, workspace));
      joining = accept('guest', token);
      // Long enough for the join to reach the rows held here.
      await new Promise((resolve) => setTimeout(resolve, 300));
    });
    expect(await joining).toMatchObject({ ok: false });
    expect(await member('guest')).toBeUndefined();
  });

  it('deletes an account, its sign-in and its access, but not history', async () => {
    expect((await deleteAccount(db(), person('owner'), clock)).message).toMatch(
      /only owner/,
    );
    await addPerson('second', 'owner');
    const token = await invite();
    expect(await deleteAccount(db(), person('owner'), clock)).toMatchObject({
      ok: true,
    });
    const [row] = await db()
      .select()
      .from(users)
      .where(eq(users.id, person('owner')));
    expect(row).toMatchObject({
      authSubject: null,
      displayName: 'Former member',
    });
    expect(
      await db()
        .select()
        .from(authUsers)
        .where(eq(authUsers.id, authSubject('owner'))),
    ).toEqual([]);
    expect(await member('owner')).toBeUndefined();
    expect(await accept('guest', token)).toMatchObject({ ok: false });
    // A session that outlives the account cannot join or delete again.
    const fresh = await run('second', 'invitation.create', { role: 'viewer' });
    expect(await accept('owner', fresh.token!)).toMatchObject({ ok: false });
    expect(await deleteAccount(db(), person('owner'), clock)).toMatchObject({
      ok: false,
    });
    await expect(
      new PostgresWorkspaceAccessRepository(db()).ensureApplicationUser({
        authSubject: authSubject('owner'),
        displayName: 'Back again',
        occurredAt: isoTimestamp(now.toISOString()),
        principalId: principalId('principal_back_again'),
      }),
    ).rejects.toThrow();
    const { log } = await loadWorkspaceSettings(db(), workspace, now);
    expect(log.map(({ action }) => action)).toContain('account.deleted');
  });

  it('keeps an owner when two owners delete their accounts at once', async () => {
    await addPerson('second', 'owner');
    const results = await Promise.all([
      deleteAccount(db(), person('owner'), clock),
      deleteAccount(db(), person('second'), clock),
    ]);
    expect(results.filter(({ ok }) => ok)).toHaveLength(1);
  });

  it('gives a deleted account no new workspace', async () => {
    expect(await deleteAccount(db(), person('guest'), clock)).toMatchObject({
      ok: true,
    });
    await expect(
      new PostgresWorkspaceAccessRepository(db()).createOwnedWorkspace({
        id: workspaceId(`orphan_${round}`),
        name: 'Orphan',
        slug: `orphan-${round}`,
        ownerUserId: person('guest'),
        membershipId: entityId<'workspace-membership'>(`orphan_${round}`),
        eventId: entityId<'workspace-access-event'>(`orphan_event_${round}`),
        occurredAt: isoTimestamp(now.toISOString()),
      }),
    ).rejects.toThrow();
  });

  it('takes a name from the account, not from an older session', async () => {
    await db()
      .update(authUsers)
      .set({ name: 'New name' })
      .where(eq(authUsers.id, authSubject('viewer')));
    const user = await new PostgresWorkspaceAccessRepository(
      db(),
    ).ensureApplicationUser({
      authSubject: authSubject('viewer'),
      displayName: 'Old name',
      occurredAt: isoTimestamp(now.toISOString()),
      principalId: principalId('principal_viewer'),
    });
    expect(user).toMatchObject({
      id: person('viewer'),
      displayName: 'New name',
    });
  });

  it('stops a write by someone who lost the permission for it', async () => {
    const target = await about('viewer');
    const write = (name: string, change: string) =>
      db().transaction((tx) =>
        confirmMember(tx, workspace, person(name), change),
      );
    const lost = /lost access/;
    await expect(write('guest', 'scope.item.saved')).rejects.toThrow(lost);
    await run('owner', 'member.role', { ...target, role: 'contributor' });
    await expect(write('viewer', 'scope.item.saved')).resolves.toBeUndefined();
    // Editing and publishing are different permissions.
    await expect(write('viewer', 'scope.baseline.published')).rejects.toThrow(
      lost,
    );
    await run('owner', 'member.suspend', await about('viewer'));
    await expect(write('viewer', 'scope.item.saved')).rejects.toThrow(lost);
  });

  it('counts tries made at the same moment', async () => {
    const consume = (at = now) =>
      new PostgresDemoSandboxRateLimiter(db()).consume({
        keyDigest: String(round).padStart(64, '0'),
        now: at,
        limit: 5,
        windowMinutes: 10,
      });
    const first = await Promise.all(Array.from({ length: 8 }, () => consume()));
    expect(first.filter(Boolean)).toHaveLength(5);
    expect(await consume()).toBe(false);
    expect(await consume(new Date(now.getTime() + 10 * 60_000))).toBe(true);
  });

  it('stops database work that runs past its deadline', async () => {
    await expect(
      withDeadline(db(), 50, (tx) => tx.execute(sql`select pg_sleep(5)`)),
    ).rejects.toMatchObject({ cause: { code: '57014' } });
  });

  it('keeps error reports for thirty days', async () => {
    const save = (days: number, event: OperationalEvent) =>
      insertEvent(db(), event, new Date(now.getTime() - days * DAY));
    const error = new TypeError('Fictional Person could not open it');
    await save(31, { kind: 'server-error', route: '/[slug]', error });
    await save(29, { kind: 'server-error', route: '/[slug]', error });
    await save(0, { kind: 'slow-operation', route: 'x', durationMs: 2100.4 });
    await deleteOldEvents(db(), now);
    const left = await db()
      .select()
      .from(operationalEvents)
      .orderBy(operationalEvents.occurredAt);
    expect(left).toMatchObject([
      { kind: 'server-error', errorClass: 'TypeError', durationMs: null },
      { kind: 'slow-operation', errorClass: null, durationMs: 2100 },
    ]);
    expect(JSON.stringify(left)).not.toContain('Fictional Person');
  });

  it('does not let the access log be rewritten', async () => {
    await invite();
    const mine = eq(workspaceAccessEvents.workspaceId, workspace);
    await expect(
      db().update(workspaceAccessEvents).set({ action: 'edited' }).where(mine),
    ).rejects.toThrow();
    await expect(
      db().delete(workspaceAccessEvents).where(mine),
    ).rejects.toThrow();
  });
});
