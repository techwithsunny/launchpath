import type { EntityId, WorkspaceId } from './contracts';
import { failure, success, type DomainResult } from './errors';
import type { PermissionDecision, PermissionPrincipal } from './permissions';
import type { ResponseState } from './states';

export type RequirementPriority = 'critical' | 'high' | 'medium' | 'low';

export type RequirementSource = Readonly<{
  id: EntityId<'questionnaire-response'>;
  workspaceId: WorkspaceId;
  projectId: EntityId<'implementation-project'>;
  state: ResponseState;
  accessible: boolean;
}>;

export type RequirementDraft = Readonly<{
  statement: string;
  rationale: string;
  acceptanceCriteria: string;
  priority: RequirementPriority;
  ownerStakeholderId: EntityId<'stakeholder'>;
  sourceResponseId: EntityId<'questionnaire-response'>;
}>;

export function authorizeResponseEdit(
  input: Readonly<{
    principal: PermissionPrincipal;
    workspaceId: WorkspaceId;
    canonical: boolean;
  }>,
): PermissionDecision {
  if (input.principal.kind === 'public-visitor') {
    return { allowed: false, reason: 'authentication-required' };
  }

  if (input.canonical) {
    return { allowed: false, reason: 'canonical-record-read-only' };
  }

  return input.principal.workspaceIds.includes(input.workspaceId)
    ? { allowed: true }
    : { allowed: false, reason: 'workspace-mismatch' };
}

export function createRequirementFromResponse(
  input: Readonly<{
    workspaceId: WorkspaceId;
    projectId: EntityId<'implementation-project'>;
    source: RequirementSource | null;
    draft: Omit<RequirementDraft, 'sourceResponseId'>;
  }>,
): DomainResult<RequirementDraft> {
  const { source } = input;

  if (source === null || !source.accessible) {
    return failure(
      'missing-evidence',
      'A requirement needs an accessible questionnaire response source.',
      ['questionnaire-response'],
    );
  }

  if (
    source.workspaceId !== input.workspaceId ||
    source.projectId !== input.projectId
  ) {
    return failure(
      'forbidden',
      'The response source is outside the requirement workspace or project.',
    );
  }

  if (source.state !== 'confirmed') {
    return failure(
      'invariant-violation',
      'Only a confirmed response can create a requirement.',
      ['confirmed-response'],
    );
  }

  const requiredText = [
    input.draft.statement,
    input.draft.rationale,
    input.draft.acceptanceCriteria,
  ];
  if (requiredText.some((value) => value.trim().length === 0)) {
    return failure(
      'invariant-violation',
      'Statement, rationale, and acceptance criteria are required.',
    );
  }

  return success({ ...input.draft, sourceResponseId: source.id });
}

export function uncoveredConfirmedRequirementIds(
  requirements: ReadonlyArray<
    Readonly<{
      id: EntityId<'requirement'>;
      sourceState: ResponseState;
      uatCoverageCount: number;
    }>
  >,
): readonly EntityId<'requirement'>[] {
  return requirements
    .filter(
      (requirement) =>
        requirement.sourceState === 'confirmed' &&
        requirement.uatCoverageCount === 0,
    )
    .map((requirement) => requirement.id);
}
