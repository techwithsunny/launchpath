import type { PrincipalKind } from './permissions';

export const corpusVisibilities = ['public', 'workspace'] as const;
export const corpusDocumentStates = [
  'active',
  'superseded',
  'deleted',
] as const;

export type CorpusVisibility = (typeof corpusVisibilities)[number];
export type CorpusDocumentState = (typeof corpusDocumentStates)[number];

export type ApprovedCorpusRecord = Readonly<{
  workspaceId: string;
  projectId: string;
  entityType: string;
  entityId: string;
  entityVersion: number;
  title: string;
  body: string;
  sourcePath: string;
  occurredAt: string;
  approvedAt: string;
  visibility: CorpusVisibility;
  permissionTags: readonly string[];
  isPromptInjectionFixture?: boolean;
}>;

export type CorpusDocument = Readonly<{
  id: string;
  workspaceId: string;
  projectId: string;
  entityType: string;
  entityId: string;
  entityVersion: number;
  title: string;
  canonicalText: string;
  sourcePath: string;
  occurredAt: string;
  approvedAt: string;
  indexedAt: string;
  visibility: CorpusVisibility;
  permissionTags: readonly string[];
  contentChecksum: string;
  state: CorpusDocumentState;
  isPromptInjectionFixture: boolean;
}>;

export type CorpusChunk = Readonly<{
  id: string;
  documentId: string;
  ordinal: number;
  text: string;
  workspaceId: string;
  projectId: string;
  entityType: string;
  entityId: string;
  entityVersion: number;
  sourcePath: string;
  occurredAt: string;
  indexedAt: string;
  visibility: CorpusVisibility;
  permissionTags: readonly string[];
}>;

export type CorpusAccessContext = Readonly<{
  workspaceId: string;
  projectId: string;
  principalKind: PrincipalKind;
  permissionTags: readonly string[];
}>;

const safeMetadata = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,159}$/;
const safePath = /^\/projects\/[a-z0-9-]+(?:\/[a-z0-9._~!$&'()*+,;=:@%-]+)*$/;

function normalizePlainText(value: string): string {
  return value
    .normalize('NFKC')
    .replaceAll('\u0000', '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function assertCanonicalUtcTimestamp(value: string): void {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString() !== value)
    throw new Error('Corpus timestamps must be canonical UTC ISO values.');
}

export function canonicalCorpusText(record: ApprovedCorpusRecord): string {
  for (const value of [
    record.workspaceId,
    record.projectId,
    record.entityType,
    record.entityId,
  ]) {
    if (!safeMetadata.test(value))
      throw new Error('Corpus metadata must use bounded safe identifiers.');
  }
  if (!Number.isInteger(record.entityVersion) || record.entityVersion < 1)
    throw new Error('Corpus entity versions must be positive integers.');
  for (const timestamp of [record.occurredAt, record.approvedAt])
    assertCanonicalUtcTimestamp(timestamp);
  if (!safePath.test(record.sourcePath))
    throw new Error('Corpus lineage must use an internal project path.');
  const title = normalizePlainText(record.title).replace(/\n+/g, ' ');
  const body = normalizePlainText(record.body);
  if (!title || !body)
    throw new Error('Approved corpus text must not be empty.');
  if (title.length > 240 || body.length > 100_000)
    throw new Error('Approved corpus text exceeds the ingestion boundary.');
  const permissionTags = [...new Set(record.permissionTags)].sort();
  if (permissionTags.some((tag) => !safeMetadata.test(tag)))
    throw new Error('Corpus permission tags must be safe identifiers.');
  return [
    `Title: ${title}`,
    `Record: ${record.entityType}/${record.entityId}@${record.entityVersion}`,
    `Occurred: ${record.occurredAt}`,
    `Access: ${record.visibility}${permissionTags.length ? ` [${permissionTags.join(', ')}]` : ''}`,
    '',
    body,
  ].join('\n');
}

export function chunkCorpusText(
  canonicalText: string,
  options: Readonly<{
    maxCharacters?: number;
    overlapCharacters?: number;
  }> = {},
): readonly string[] {
  const maxCharacters = options.maxCharacters ?? 900;
  const overlapCharacters = options.overlapCharacters ?? 120;
  if (
    maxCharacters < 240 ||
    overlapCharacters < 0 ||
    overlapCharacters >= maxCharacters / 2
  )
    throw new Error('Corpus chunk settings are outside the supported bounds.');
  const words = canonicalText.match(/\S+/g) ?? [];
  if (words.some((word) => word.length > maxCharacters - overlapCharacters - 1))
    throw new Error('Corpus text contains a token too long to chunk safely.');
  const chunks: string[] = [];
  let current: string[] = [];
  let length = 0;
  for (const word of words) {
    const nextLength = length + (current.length ? 1 : 0) + word.length;
    if (current.length && nextLength > maxCharacters) {
      chunks.push(current.join(' '));
      const overlap: string[] = [];
      let overlapLength = 0;
      for (let index = current.length - 1; index >= 0; index -= 1) {
        const candidate = current[index];
        if (!candidate) continue;
        const candidateLength =
          overlapLength + (overlap.length ? 1 : 0) + candidate.length;
        if (candidateLength > overlapCharacters) break;
        overlap.unshift(candidate);
        overlapLength = candidateLength;
      }
      current = overlap;
      length = overlapLength;
    }
    current.push(word);
    length += (current.length > 1 ? 1 : 0) + word.length;
  }
  if (current.length) chunks.push(current.join(' '));
  return chunks;
}

export function canAccessCorpusDocument(
  context: CorpusAccessContext,
  document: Pick<
    CorpusDocument,
    'workspaceId' | 'projectId' | 'visibility' | 'permissionTags' | 'state'
  >,
): boolean {
  if (
    document.state !== 'active' ||
    document.workspaceId !== context.workspaceId ||
    document.projectId !== context.projectId
  )
    return false;
  if (document.visibility === 'public') return true;
  if (!['workspace-member', 'system'].includes(context.principalKind))
    return false;
  const granted = new Set(context.permissionTags);
  return document.permissionTags.every((tag) => granted.has(tag));
}
