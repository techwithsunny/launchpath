import {
  cloneSandboxSource,
  expiresSandboxAt,
  isSandboxExpired,
  mutateSandbox,
  SANDBOX_CREATION_LIMIT,
  SANDBOX_RATE_WINDOW_MINUTES,
  type SandboxMutation,
  type SandboxSnapshot,
  type SandboxSource,
} from '../../domain/demo-sandbox';

export type SandboxSession = Readonly<{
  id: string;
  tokenDigest: string;
  source: SandboxSource;
  snapshot: SandboxSnapshot;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}>;

export interface SandboxRepository {
  insert(session: SandboxSession): Promise<void>;
  findByTokenDigest(tokenDigest: string): Promise<SandboxSession | null>;
  replaceSnapshot(
    id: string,
    snapshot: SandboxSnapshot,
    updatedAt: Date,
  ): Promise<boolean>;
  listExpired(
    now: Date,
  ): Promise<
    readonly Readonly<{ id: string; uploadKeys: readonly string[] }>[]
  >;
  listUploadKeys(id: string): Promise<readonly string[]>;
  deleteById(id: string): Promise<void>;
}

export interface SandboxRateLimiter {
  consume(
    input: Readonly<{
      keyDigest: string;
      now: Date;
      limit: number;
      windowMinutes: number;
    }>,
  ): Promise<boolean>;
}

export interface SandboxObjectStore {
  delete(key: string): Promise<void>;
}

export type SandboxSecrets = Readonly<{
  createToken: () => string;
  createId: () => string;
  digest: (value: string) => string;
}>;

export class SandboxLimitError extends Error {}
export class SandboxNotFoundError extends Error {}

export class SandboxService {
  constructor(
    private readonly repository: SandboxRepository,
    private readonly rateLimiter: SandboxRateLimiter,
    private readonly objectStore: SandboxObjectStore,
    private readonly secrets: SandboxSecrets,
  ) {}

  async create(
    input: Readonly<{
      source: SandboxSource;
      clientKey: string;
      now: Date;
    }>,
  ): Promise<Readonly<{ token: string; session: SandboxSession }>> {
    const permitted = await this.rateLimiter.consume({
      keyDigest: this.secrets.digest(input.clientKey),
      now: input.now,
      limit: SANDBOX_CREATION_LIMIT,
      windowMinutes: SANDBOX_RATE_WINDOW_MINUTES,
    });
    if (!permitted)
      throw new SandboxLimitError('Sandbox creation limit reached.');
    const token = this.secrets.createToken();
    const session = {
      id: this.secrets.createId(),
      tokenDigest: this.secrets.digest(token),
      source: input.source,
      snapshot: cloneSandboxSource(input.source, input.now.toISOString()),
      expiresAt: expiresSandboxAt(input.now),
      createdAt: input.now,
      updatedAt: input.now,
    } satisfies SandboxSession;
    await this.repository.insert(session);
    return { token, session };
  }

  async read(token: string, now: Date): Promise<SandboxSession> {
    const session = await this.repository.findByTokenDigest(
      this.secrets.digest(token),
    );
    if (session === null || isSandboxExpired(session.expiresAt, now))
      throw new SandboxNotFoundError('Sandbox session is missing or expired.');
    return session;
  }

  async mutate(
    token: string,
    mutation: SandboxMutation,
    now: Date,
  ): Promise<SandboxSession> {
    const session = await this.read(token, now);
    const snapshot = mutateSandbox(
      session.snapshot,
      mutation,
      now.toISOString(),
    );
    const replaced = await this.repository.replaceSnapshot(
      session.id,
      snapshot,
      now,
    );
    if (!replaced)
      throw new SandboxNotFoundError('Sandbox session disappeared.');
    return { ...session, snapshot, updatedAt: now };
  }

  async reset(token: string, now: Date): Promise<SandboxSession> {
    const session = await this.read(token, now);
    const snapshot = cloneSandboxSource(session.source, now.toISOString());
    const replaced = await this.repository.replaceSnapshot(
      session.id,
      snapshot,
      now,
    );
    if (!replaced)
      throw new SandboxNotFoundError('Sandbox session disappeared.');
    return { ...session, snapshot, updatedAt: now };
  }

  async delete(token: string): Promise<void> {
    const session = await this.repository.findByTokenDigest(
      this.secrets.digest(token),
    );
    if (session !== null) {
      const uploadKeys = await this.repository.listUploadKeys(session.id);
      for (const key of uploadKeys) await this.objectStore.delete(key);
      await this.repository.deleteById(session.id);
    }
  }

  async cleanup(now: Date): Promise<number> {
    const expired = await this.repository.listExpired(now);
    for (const session of expired) {
      for (const key of session.uploadKeys) await this.objectStore.delete(key);
      await this.repository.deleteById(session.id);
    }
    return expired.length;
  }
}
