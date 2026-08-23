import { describe, expect, it } from 'vitest';

import {
  cloneSandboxSource,
  mutateSandbox,
  SANDBOX_CREATION_LIMIT,
  sandboxExpiryNotice,
} from '../../domain/demo-sandbox';
import {
  SandboxLimitError,
  SandboxNotFoundError,
  SandboxService,
  type SandboxRateLimiter,
  type SandboxRepository,
  type SandboxSession,
} from '../../modules/sandbox/service';

class MemoryRepository implements SandboxRepository {
  sessions = new Map<string, SandboxSession>();
  uploads = new Map<string, string[]>();

  async insert(session: SandboxSession) {
    this.sessions.set(session.id, structuredClone(session));
  }

  async findByTokenDigest(tokenDigest: string) {
    return (
      [...this.sessions.values()].find(
        (session) => session.tokenDigest === tokenDigest,
      ) ?? null
    );
  }

  async replaceSnapshot(
    id: string,
    snapshot: SandboxSession['snapshot'],
    updatedAt: Date,
  ) {
    const session = this.sessions.get(id);
    if (!session || session.expiresAt <= updatedAt) return false;
    this.sessions.set(id, { ...session, snapshot, updatedAt });
    return true;
  }

  async listExpired(now: Date) {
    return [...this.sessions.values()]
      .filter((session) => session.expiresAt <= now)
      .map((session) => ({
        id: session.id,
        uploadKeys: this.uploads.get(session.id) ?? [],
      }));
  }

  async listUploadKeys(id: string) {
    return this.uploads.get(id) ?? [];
  }

  async deleteById(id: string) {
    this.sessions.delete(id);
    this.uploads.delete(id);
  }
}

class MemoryRateLimiter implements SandboxRateLimiter {
  attempts = new Map<string, { count: number; startedAt: Date }>();

  async consume(input: Parameters<SandboxRateLimiter['consume']>[0]) {
    const existing = this.attempts.get(input.keyDigest);
    const elapsed = existing
      ? input.now.getTime() - existing.startedAt.getTime()
      : Number.POSITIVE_INFINITY;
    if (!existing || elapsed >= input.windowMinutes * 60 * 1000) {
      this.attempts.set(input.keyDigest, { count: 1, startedAt: input.now });
      return true;
    }
    if (existing.count >= input.limit) return false;
    existing.count += 1;
    return true;
  }
}

function harness() {
  const repository = new MemoryRepository();
  const rateLimiter = new MemoryRateLimiter();
  const deletedObjects: string[] = [];
  let sequence = 0;
  const service = new SandboxService(
    repository,
    rateLimiter,
    { delete: async (key) => void deletedObjects.push(key) },
    {
      createToken: () => `token-${++sequence}`,
      createId: () => `session-${sequence}`,
      digest: (value) => `digest:${value}`,
    },
  );
  return { repository, rateLimiter, deletedObjects, service };
}

describe('anonymous disposable sandboxes', () => {
  it('raises an expiry alert in the final hour and marks elapsed copies expired', () => {
    const now = new Date('2026-08-23T08:00:00.000Z');
    expect(sandboxExpiryNotice(new Date('2026-08-23T09:00:01.000Z'), now)).toBe(
      'active',
    );
    expect(sandboxExpiryNotice(new Date('2026-08-23T09:00:00.000Z'), now)).toBe(
      'expires-soon',
    );
    expect(sandboxExpiryNotice(now, now)).toBe('expired');
  });
  it('recalculates bounded changes without mutating the canonical snapshot', () => {
    const canonical = cloneSandboxSource(
      'juniper-metrics',
      '2026-08-23T08:00:00.000Z',
    );
    const changed = mutateSandbox(
      canonical,
      { kind: 'uat', outcome: 'fail' },
      '2026-08-23T08:01:00.000Z',
    );

    expect(canonical.readiness).toEqual({
      rawScore: 91,
      activeGateCount: 0,
      finalScore: 91,
      label: 'ready',
    });
    expect(changed.readiness).toEqual({
      rawScore: 84,
      activeGateCount: 1,
      finalScore: 59,
      label: 'not-ready',
    });
    expect(changed.revision).toBe(2);
  });

  it('isolates opaque sessions and rejects cross-session tokens', async () => {
    const { service } = harness();
    const now = new Date('2026-08-23T08:00:00.000Z');
    const alpha = await service.create({
      source: 'juniper-metrics',
      clientKey: 'client-alpha',
      now,
    });
    const beta = await service.create({
      source: 'northstar-freight',
      clientKey: 'client-beta',
      now,
    });
    await service.mutate(
      alpha.token,
      { kind: 'mapping', outcome: 'fail' },
      new Date('2026-08-23T08:01:00.000Z'),
    );

    expect((await service.read(beta.token, now)).snapshot.revision).toBe(1);
    await expect(service.read('token-alpha-wrong', now)).rejects.toBeInstanceOf(
      SandboxNotFoundError,
    );
  });

  it('rate-limits creation within the configured window', async () => {
    const { service } = harness();
    const now = new Date('2026-08-23T08:00:00.000Z');
    for (let index = 0; index < SANDBOX_CREATION_LIMIT; index += 1)
      await service.create({
        source: 'juniper-metrics',
        clientKey: 'same',
        now,
      });
    await expect(
      service.create({ source: 'juniper-metrics', clientKey: 'same', now }),
    ).rejects.toBeInstanceOf(SandboxLimitError);
  });

  it('deletes expired rows and object keys idempotently', async () => {
    const { service, repository, deletedObjects } = harness();
    const created = await service.create({
      source: 'juniper-metrics',
      clientKey: 'cleanup-client',
      now: new Date('2026-08-23T08:00:00.000Z'),
    });
    repository.uploads.set(created.session.id, ['opaque_upload_01']);

    expect(await service.cleanup(new Date('2026-08-24T08:00:00.000Z'))).toBe(1);
    expect(deletedObjects).toEqual(['opaque_upload_01']);
    expect(await service.cleanup(new Date('2026-08-24T08:01:00.000Z'))).toBe(0);
  });

  it('reset restores only the disposable copy and delete removes its files', async () => {
    const { service, repository, deletedObjects } = harness();
    const now = new Date('2026-08-23T08:00:00.000Z');
    const created = await service.create({
      source: 'northstar-freight',
      clientKey: 'reset-client',
      now,
    });
    await service.mutate(
      created.token,
      { kind: 'risk', outcome: 'accepted' },
      new Date('2026-08-23T08:01:00.000Z'),
    );
    expect(
      (await service.reset(created.token, new Date('2026-08-23T08:02:00.000Z')))
        .snapshot.revision,
    ).toBe(1);
    repository.uploads.set(created.session.id, ['opaque_upload_02']);
    await service.delete(created.token);
    expect(deletedObjects).toEqual(['opaque_upload_02']);
    await expect(service.read(created.token, now)).rejects.toBeInstanceOf(
      SandboxNotFoundError,
    );
  });
});
