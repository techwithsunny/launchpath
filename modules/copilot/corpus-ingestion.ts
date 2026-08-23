import { createHash } from 'node:crypto';

import {
  assertCanonicalUtcTimestamp,
  canAccessCorpusDocument,
  canonicalCorpusText,
  chunkCorpusText,
  type ApprovedCorpusRecord,
  type CorpusAccessContext,
  type CorpusChunk,
  type CorpusDocument,
} from '../../domain/evidence-corpus';
import { deterministicId } from '../../domain/determinism';

export type CorpusLineage = Readonly<{
  chunkId: string;
  documentId: string;
  workspaceId: string;
  projectId: string;
  entityType: string;
  entityId: string;
  entityVersion: number;
  sourcePath: string;
  state: CorpusDocument['state'];
}>;

export interface CorpusRepository {
  replaceDocument(
    document: CorpusDocument,
    chunks: readonly CorpusChunk[],
  ): Promise<'inserted' | 'current'>;
  replaceChunks(
    scope: Readonly<{ workspaceId: string; projectId: string }>,
    documentId: string,
    chunks: readonly CorpusChunk[],
  ): Promise<boolean>;
  markDeleted(
    scope: Readonly<{ workspaceId: string; projectId: string }>,
    documentId: string,
    deletedAt: string,
  ): Promise<boolean>;
  listActive(
    scope: Readonly<{ workspaceId: string; projectId: string }>,
  ): Promise<
    readonly Readonly<{ document: CorpusDocument; chunk: CorpusChunk }>[]
  >;
  findDocument(
    scope: Readonly<{ workspaceId: string; projectId: string }>,
    documentId: string,
  ): Promise<CorpusDocument | null>;
  resolveLineage(
    scope: Readonly<{ workspaceId: string; projectId: string }>,
    chunkId: string,
  ): Promise<CorpusLineage | null>;
}

function checksum(value: string): string {
  return `sha256:${createHash('sha256').update(value).digest('hex')}`;
}

function buildChunks(document: CorpusDocument): readonly CorpusChunk[] {
  return chunkCorpusText(document.canonicalText).map((text, index) => ({
    id: deterministicId<'corpus-chunk'>(
      'corpus-chunk',
      `${document.id}:${index + 1}:${checksum(text)}`,
    ),
    documentId: document.id,
    ordinal: index + 1,
    text,
    workspaceId: document.workspaceId,
    projectId: document.projectId,
    entityType: document.entityType,
    entityId: document.entityId,
    entityVersion: document.entityVersion,
    sourcePath: document.sourcePath,
    occurredAt: document.occurredAt,
    indexedAt: document.indexedAt,
    visibility: document.visibility,
    permissionTags: document.permissionTags,
  }));
}

export class CorpusIngestionService {
  constructor(private readonly repository: CorpusRepository) {}

  async ingest(
    record: ApprovedCorpusRecord,
    indexedAt: string,
  ): Promise<
    Readonly<{
      documentId: string;
      chunks: number;
      status: 'inserted' | 'current';
    }>
  > {
    assertCanonicalUtcTimestamp(indexedAt);
    const canonicalText = canonicalCorpusText(record);
    const document = {
      id: deterministicId<'corpus-document'>(
        'corpus-document',
        `${record.workspaceId}:${record.projectId}:${record.entityType}:${record.entityId}:${record.entityVersion}`,
      ),
      workspaceId: record.workspaceId,
      projectId: record.projectId,
      entityType: record.entityType,
      entityId: record.entityId,
      entityVersion: record.entityVersion,
      title: canonicalText.slice(7, canonicalText.indexOf('\n')),
      canonicalText,
      sourcePath: record.sourcePath,
      occurredAt: record.occurredAt,
      approvedAt: record.approvedAt,
      indexedAt,
      visibility: record.visibility,
      permissionTags: [...new Set(record.permissionTags)].sort(),
      contentChecksum: checksum(canonicalText),
      state: 'active',
      isPromptInjectionFixture: record.isPromptInjectionFixture ?? false,
    } satisfies CorpusDocument;
    const chunks = buildChunks(document);
    const status = await this.repository.replaceDocument(document, chunks);
    return { documentId: document.id, chunks: chunks.length, status };
  }

  async reindex(
    scope: Readonly<{ workspaceId: string; projectId: string }>,
    documentId: string,
    indexedAt: string,
  ): Promise<boolean> {
    assertCanonicalUtcTimestamp(indexedAt);
    const current = await this.repository.findDocument(scope, documentId);
    if (!current || current.state !== 'active') return false;
    const document = { ...current, indexedAt };
    return this.repository.replaceChunks(
      scope,
      documentId,
      buildChunks(document),
    );
  }

  delete(
    scope: Readonly<{ workspaceId: string; projectId: string }>,
    documentId: string,
    deletedAt: string,
  ): Promise<boolean> {
    assertCanonicalUtcTimestamp(deletedAt);
    return this.repository.markDeleted(scope, documentId, deletedAt);
  }

  async listAccessible(context: CorpusAccessContext) {
    const candidates = await this.repository.listActive(context);
    return candidates.filter(({ document }) =>
      canAccessCorpusDocument(context, document),
    );
  }

  lineage(
    scope: Readonly<{ workspaceId: string; projectId: string }>,
    chunkId: string,
  ): Promise<CorpusLineage | null> {
    return this.repository.resolveLineage(scope, chunkId);
  }
}
