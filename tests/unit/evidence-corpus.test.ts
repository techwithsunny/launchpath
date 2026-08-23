import { describe, expect, it } from 'vitest';

import {
  canAccessCorpusDocument,
  canonicalCorpusText,
  chunkCorpusText,
  type ApprovedCorpusRecord,
  type CorpusDocument,
} from '../../domain/evidence-corpus';

const record: ApprovedCorpusRecord = {
  workspaceId: 'workspace_synthetic_alpha',
  projectId: 'project_synthetic_alpha',
  entityType: 'requirement',
  entityId: 'requirement_synthetic_alpha',
  entityVersion: 2,
  title: '  Qualification\t evidence ',
  body: 'First line.\r\n\r\n  Second   line with synthetic evidence.',
  sourcePath: '/projects/synthetic-alpha/discovery',
  occurredAt: '2026-08-23T08:00:00.000Z',
  approvedAt: '2026-08-23T08:05:00.000Z',
  visibility: 'workspace',
  permissionTags: ['viewer', 'evaluator', 'viewer'],
};

describe('evidence corpus policy', () => {
  it('produces a deterministic plain-text record with explicit lineage and access metadata', () => {
    const canonical = canonicalCorpusText(record);
    expect(canonical).toContain('Title: Qualification evidence');
    expect(canonical).toContain(
      'Record: requirement/requirement_synthetic_alpha@2',
    );
    expect(canonical).toContain('Access: workspace [evaluator, viewer]');
    expect(canonical).not.toContain('\r');
    expect(canonicalCorpusText(record)).toBe(canonical);
  });

  it('creates bounded deterministic overlapping chunks', () => {
    const text = Array.from(
      { length: 160 },
      (_, index) => `synthetic-word-${index}`,
    ).join(' ');
    const chunks = chunkCorpusText(text, {
      maxCharacters: 300,
      overlapCharacters: 60,
    });
    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks.every((chunk) => chunk.length <= 300)).toBe(true);
    expect(
      chunks.slice(1).every((chunk, index) => {
        const previous = chunks[index]?.split(' ').at(-1);
        return previous ? chunk.includes(previous) : false;
      }),
    ).toBe(true);
    expect(
      chunkCorpusText(text, {
        maxCharacters: 300,
        overlapCharacters: 60,
      }),
    ).toEqual(chunks);
  });

  it('rejects unsafe timestamps and tokens that cannot fit the chunk bound', () => {
    expect(() =>
      canonicalCorpusText({ ...record, approvedAt: 'not-a-timestamp' }),
    ).toThrow('canonical UTC ISO');
    expect(() =>
      chunkCorpusText('x'.repeat(241), {
        maxCharacters: 300,
        overlapCharacters: 60,
      }),
    ).toThrow('token too long');
  });

  it('fails closed across workspace, project, state, and permission boundaries', () => {
    const document = {
      workspaceId: record.workspaceId,
      projectId: record.projectId,
      visibility: 'workspace',
      permissionTags: ['evaluator'],
      state: 'active',
    } satisfies Pick<
      CorpusDocument,
      'workspaceId' | 'projectId' | 'visibility' | 'permissionTags' | 'state'
    >;
    const context = {
      workspaceId: record.workspaceId,
      projectId: record.projectId,
      principalKind: 'workspace-member' as const,
      permissionTags: ['evaluator'],
    };
    expect(canAccessCorpusDocument(context, document)).toBe(true);
    expect(
      canAccessCorpusDocument(
        { ...context, workspaceId: 'workspace_synthetic_beta' },
        document,
      ),
    ).toBe(false);
    expect(
      canAccessCorpusDocument(
        { ...context, principalKind: 'public-visitor', permissionTags: [] },
        document,
      ),
    ).toBe(false);
    expect(
      canAccessCorpusDocument(context, {
        ...document,
        state: 'superseded',
      }),
    ).toBe(false);
  });
});
