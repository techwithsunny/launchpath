export const projectTemplateStatuses = [
  'draft',
  'published',
  'retired',
] as const;

export type ProjectTemplateStatus = (typeof projectTemplateStatuses)[number];

export type ProjectTemplateContent = Readonly<{
  workstreams: readonly string[];
  discoveryQuestions: readonly string[];
  initialScope: Readonly<{
    inScope: readonly string[];
    outOfScope: readonly string[];
    assumptions: readonly string[];
  }>;
}>;

export type TemplatePolicyDecision =
  | Readonly<{ allowed: true }>
  | Readonly<{
      allowed: false;
      reason: 'retired-template' | 'nothing-to-publish' | 'version-conflict';
    }>;

function normalizeLines(
  lines: readonly string[],
  limit: number,
): readonly string[] {
  const unique = new Set(
    lines
      .map((line) => line.trim().replace(/\s+/g, ' '))
      .filter((line) => line.length > 0)
      .map((line) => line.slice(0, 240)),
  );
  return [...unique].slice(0, limit);
}

export function normalizeProjectTemplateContent(
  content: ProjectTemplateContent,
): ProjectTemplateContent {
  return {
    workstreams: normalizeLines(content.workstreams, 12),
    discoveryQuestions: normalizeLines(content.discoveryQuestions, 30),
    initialScope: {
      inScope: normalizeLines(content.initialScope.inScope, 30),
      outOfScope: normalizeLines(content.initialScope.outOfScope, 30),
      assumptions: normalizeLines(content.initialScope.assumptions, 30),
    },
  };
}

export function projectTemplateContentIsPublishable(
  content: ProjectTemplateContent,
): boolean {
  return (
    content.workstreams.length > 0 &&
    content.discoveryQuestions.length > 0 &&
    content.initialScope.inScope.length > 0
  );
}

export function evaluateTemplatePublish(
  input: Readonly<{
    status: ProjectTemplateStatus;
    content: ProjectTemplateContent;
    expectedRecordVersion: number;
    actualRecordVersion: number;
  }>,
): TemplatePolicyDecision {
  if (input.expectedRecordVersion !== input.actualRecordVersion) {
    return { allowed: false, reason: 'version-conflict' };
  }
  if (input.status === 'retired') {
    return { allowed: false, reason: 'retired-template' };
  }
  if (!projectTemplateContentIsPublishable(input.content)) {
    return { allowed: false, reason: 'nothing-to-publish' };
  }
  return { allowed: true };
}

export function nextTemplateVersion(latest: number | null): number {
  if (latest !== null && (!Number.isSafeInteger(latest) || latest < 1)) {
    throw new TypeError('Latest template version must be a positive integer.');
  }
  return (latest ?? 0) + 1;
}

export function canEditTemplate(status: ProjectTemplateStatus): boolean {
  return status !== 'retired';
}
