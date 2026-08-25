import { describe, expect, it } from 'vitest';

import {
  evaluateTemplatePublish,
  nextTemplateVersion,
  normalizeProjectTemplateContent,
} from '../../domain/project-template';

const content = normalizeProjectTemplateContent({
  workstreams: [' Discovery ', 'Discovery', 'Configuration'],
  discoveryQuestions: [' What outcome defines success? '],
  initialScope: {
    inScope: ['Synthetic workflow'],
    outOfScope: ['Production migration'],
    assumptions: ['Fictional data only'],
  },
});

describe('project template policy', () => {
  it('normalizes and deduplicates ordered template lines', () => {
    expect(content.workstreams).toEqual(['Discovery', 'Configuration']);
  });

  it('publishes only complete, current, non-retired drafts', () => {
    expect(
      evaluateTemplatePublish({
        status: 'draft',
        content,
        expectedRecordVersion: 1,
        actualRecordVersion: 1,
      }),
    ).toEqual({ allowed: true });
    expect(
      evaluateTemplatePublish({
        status: 'retired',
        content,
        expectedRecordVersion: 1,
        actualRecordVersion: 1,
      }),
    ).toEqual({ allowed: false, reason: 'retired-template' });
    expect(
      evaluateTemplatePublish({
        status: 'published',
        content,
        expectedRecordVersion: 1,
        actualRecordVersion: 2,
      }),
    ).toEqual({ allowed: false, reason: 'version-conflict' });
  });

  it('assigns deterministic sequential published versions', () => {
    expect(nextTemplateVersion(null)).toBe(1);
    expect(nextTemplateVersion(3)).toBe(4);
    expect(() => nextTemplateVersion(0)).toThrow();
  });
});
