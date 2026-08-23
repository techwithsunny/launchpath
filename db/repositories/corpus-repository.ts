import { and, eq, ne } from 'drizzle-orm';

import type { CorpusChunk, CorpusDocument } from '../../domain/evidence-corpus';
import type {
  CorpusLineage,
  CorpusRepository,
} from '../../modules/copilot/corpus-ingestion';
import type { LaunchPathDatabase } from '../client';
import { corpusChunks, corpusDocuments } from '../schema';

function mapDocument(row: typeof corpusDocuments.$inferSelect): CorpusDocument {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    projectId: row.projectId,
    entityType: row.entityType,
    entityId: row.entityId,
    entityVersion: row.entityVersion,
    title: row.title,
    canonicalText: row.canonicalText,
    sourcePath: row.sourcePath,
    occurredAt: row.occurredAt.toISOString(),
    approvedAt: row.approvedAt.toISOString(),
    indexedAt: row.indexedAt.toISOString(),
    visibility: row.visibility as CorpusDocument['visibility'],
    permissionTags: row.permissionTags,
    contentChecksum: row.contentChecksum,
    state: row.state as CorpusDocument['state'],
    isPromptInjectionFixture: row.isPromptInjectionFixture,
  };
}

function mapChunk(row: typeof corpusChunks.$inferSelect): CorpusChunk {
  return {
    id: row.id,
    documentId: row.documentId,
    ordinal: row.ordinal,
    text: row.text,
    workspaceId: row.workspaceId,
    projectId: row.projectId,
    entityType: row.entityType,
    entityId: row.entityId,
    entityVersion: row.entityVersion,
    sourcePath: row.sourcePath,
    occurredAt: row.occurredAt.toISOString(),
    indexedAt: row.indexedAt.toISOString(),
    visibility: row.visibility as CorpusChunk['visibility'],
    permissionTags: row.permissionTags,
  };
}

function documentValues(document: CorpusDocument) {
  return {
    id: document.id,
    workspaceId: document.workspaceId,
    projectId: document.projectId,
    entityType: document.entityType,
    entityId: document.entityId,
    entityVersion: document.entityVersion,
    title: document.title,
    canonicalText: document.canonicalText,
    sourcePath: document.sourcePath,
    occurredAt: new Date(document.occurredAt),
    approvedAt: new Date(document.approvedAt),
    indexedAt: new Date(document.indexedAt),
    visibility: document.visibility,
    permissionTags: document.permissionTags,
    contentChecksum: document.contentChecksum,
    state: document.state,
    isPromptInjectionFixture: document.isPromptInjectionFixture,
    updatedAt: new Date(document.indexedAt),
  };
}

function chunkValues(chunk: CorpusChunk) {
  return {
    id: chunk.id,
    documentId: chunk.documentId,
    workspaceId: chunk.workspaceId,
    projectId: chunk.projectId,
    ordinal: chunk.ordinal,
    text: chunk.text,
    entityType: chunk.entityType,
    entityId: chunk.entityId,
    entityVersion: chunk.entityVersion,
    sourcePath: chunk.sourcePath,
    occurredAt: new Date(chunk.occurredAt),
    indexedAt: new Date(chunk.indexedAt),
    visibility: chunk.visibility,
    permissionTags: chunk.permissionTags,
    createdAt: new Date(chunk.indexedAt),
  };
}

export class PostgresCorpusRepository implements CorpusRepository {
  constructor(private readonly database: LaunchPathDatabase) {}

  async replaceDocument(
    document: CorpusDocument,
    chunks: readonly CorpusChunk[],
  ): Promise<'inserted' | 'current'> {
    return this.database.transaction(async (transaction) => {
      const [existing] = await transaction
        .select()
        .from(corpusDocuments)
        .where(
          and(
            eq(corpusDocuments.workspaceId, document.workspaceId),
            eq(corpusDocuments.projectId, document.projectId),
            eq(corpusDocuments.id, document.id),
          ),
        )
        .limit(1);
      if (existing) {
        if (
          existing.state === 'active' &&
          existing.contentChecksum === document.contentChecksum
        )
          return 'current';
        throw new Error('Corpus content changed without a new entity version.');
      }
      const active = await transaction
        .select({
          id: corpusDocuments.id,
          entityVersion: corpusDocuments.entityVersion,
        })
        .from(corpusDocuments)
        .where(
          and(
            eq(corpusDocuments.workspaceId, document.workspaceId),
            eq(corpusDocuments.projectId, document.projectId),
            eq(corpusDocuments.entityType, document.entityType),
            eq(corpusDocuments.entityId, document.entityId),
            eq(corpusDocuments.state, 'active'),
            ne(corpusDocuments.id, document.id),
          ),
        );
      if (
        active.some(
          ({ entityVersion }) => entityVersion >= document.entityVersion,
        )
      )
        throw new Error('Corpus versions must advance monotonically.');
      if (active.length)
        await transaction
          .update(corpusDocuments)
          .set({
            state: 'superseded',
            supersededAt: new Date(document.indexedAt),
            updatedAt: new Date(document.indexedAt),
          })
          .where(
            and(
              eq(corpusDocuments.workspaceId, document.workspaceId),
              eq(corpusDocuments.projectId, document.projectId),
              eq(corpusDocuments.entityType, document.entityType),
              eq(corpusDocuments.entityId, document.entityId),
              eq(corpusDocuments.state, 'active'),
            ),
          );
      await transaction
        .insert(corpusDocuments)
        .values(documentValues(document));
      if (chunks.length)
        await transaction.insert(corpusChunks).values(chunks.map(chunkValues));
      return 'inserted';
    });
  }

  async replaceChunks(
    scope: Readonly<{ workspaceId: string; projectId: string }>,
    documentId: string,
    chunks: readonly CorpusChunk[],
  ): Promise<boolean> {
    return this.database.transaction(async (transaction) => {
      const [document] = await transaction
        .select({ id: corpusDocuments.id })
        .from(corpusDocuments)
        .where(
          and(
            eq(corpusDocuments.workspaceId, scope.workspaceId),
            eq(corpusDocuments.projectId, scope.projectId),
            eq(corpusDocuments.id, documentId),
            eq(corpusDocuments.state, 'active'),
          ),
        )
        .limit(1);
      if (!document) return false;
      await transaction
        .delete(corpusChunks)
        .where(
          and(
            eq(corpusChunks.workspaceId, scope.workspaceId),
            eq(corpusChunks.projectId, scope.projectId),
            eq(corpusChunks.documentId, documentId),
          ),
        );
      if (chunks.length)
        await transaction.insert(corpusChunks).values(chunks.map(chunkValues));
      const indexedAt = chunks[0]?.indexedAt;
      if (indexedAt)
        await transaction
          .update(corpusDocuments)
          .set({
            indexedAt: new Date(indexedAt),
            updatedAt: new Date(indexedAt),
          })
          .where(
            and(
              eq(corpusDocuments.workspaceId, scope.workspaceId),
              eq(corpusDocuments.projectId, scope.projectId),
              eq(corpusDocuments.id, documentId),
            ),
          );
      return true;
    });
  }

  async markDeleted(
    scope: Readonly<{ workspaceId: string; projectId: string }>,
    documentId: string,
    deletedAt: string,
  ): Promise<boolean> {
    const rows = await this.database
      .update(corpusDocuments)
      .set({
        state: 'deleted',
        deletedAt: new Date(deletedAt),
        updatedAt: new Date(deletedAt),
      })
      .where(
        and(
          eq(corpusDocuments.workspaceId, scope.workspaceId),
          eq(corpusDocuments.projectId, scope.projectId),
          eq(corpusDocuments.id, documentId),
          ne(corpusDocuments.state, 'deleted'),
        ),
      )
      .returning({ id: corpusDocuments.id });
    if (rows.length === 1) return true;
    const [existing] = await this.database
      .select({ state: corpusDocuments.state })
      .from(corpusDocuments)
      .where(
        and(
          eq(corpusDocuments.workspaceId, scope.workspaceId),
          eq(corpusDocuments.projectId, scope.projectId),
          eq(corpusDocuments.id, documentId),
        ),
      )
      .limit(1);
    return existing?.state === 'deleted';
  }

  async listActive(
    scope: Readonly<{ workspaceId: string; projectId: string }>,
  ) {
    const rows = await this.database
      .select({ document: corpusDocuments, chunk: corpusChunks })
      .from(corpusChunks)
      .innerJoin(
        corpusDocuments,
        and(
          eq(corpusDocuments.workspaceId, corpusChunks.workspaceId),
          eq(corpusDocuments.projectId, corpusChunks.projectId),
          eq(corpusDocuments.id, corpusChunks.documentId),
        ),
      )
      .where(
        and(
          eq(corpusDocuments.workspaceId, scope.workspaceId),
          eq(corpusDocuments.projectId, scope.projectId),
          eq(corpusDocuments.state, 'active'),
        ),
      );
    return rows.map(({ document, chunk }) => ({
      document: mapDocument(document),
      chunk: mapChunk(chunk),
    }));
  }

  async findDocument(
    scope: Readonly<{ workspaceId: string; projectId: string }>,
    documentId: string,
  ): Promise<CorpusDocument | null> {
    const [row] = await this.database
      .select()
      .from(corpusDocuments)
      .where(
        and(
          eq(corpusDocuments.workspaceId, scope.workspaceId),
          eq(corpusDocuments.projectId, scope.projectId),
          eq(corpusDocuments.id, documentId),
        ),
      )
      .limit(1);
    return row ? mapDocument(row) : null;
  }

  async resolveLineage(
    scope: Readonly<{ workspaceId: string; projectId: string }>,
    chunkId: string,
  ): Promise<CorpusLineage | null> {
    const [row] = await this.database
      .select({ document: corpusDocuments, chunkId: corpusChunks.id })
      .from(corpusChunks)
      .innerJoin(
        corpusDocuments,
        and(
          eq(corpusDocuments.workspaceId, corpusChunks.workspaceId),
          eq(corpusDocuments.projectId, corpusChunks.projectId),
          eq(corpusDocuments.id, corpusChunks.documentId),
        ),
      )
      .where(
        and(
          eq(corpusChunks.workspaceId, scope.workspaceId),
          eq(corpusChunks.projectId, scope.projectId),
          eq(corpusChunks.id, chunkId),
        ),
      )
      .limit(1);
    if (!row) return null;
    return {
      chunkId: row.chunkId,
      documentId: row.document.id,
      workspaceId: row.document.workspaceId,
      projectId: row.document.projectId,
      entityType: row.document.entityType,
      entityId: row.document.entityId,
      entityVersion: row.document.entityVersion,
      sourcePath: row.document.sourcePath,
      state: row.document.state as CorpusDocument['state'],
    };
  }
}
