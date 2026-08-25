import type {
  CorrelationId,
  EntityId,
  IsoTimestamp,
  WorkspaceId,
} from '../../domain/contracts';
import type { RequirementPriority } from '../../domain/discovery';
import type { ScopeItemType } from '../../domain/scope-control';
import type { ResponseState } from '../../domain/states';

export type PrivateStakeholder = Readonly<{
  id: EntityId<'stakeholder'>;
  name: string;
  role: string;
}>;

export type PrivateDiscoveryQuestion = Readonly<{
  id: EntityId<'questionnaire-question'>;
  prompt: string;
  sortOrder: number;
  response: Readonly<{
    id: EntityId<'questionnaire-response'>;
    answer: string;
    status: ResponseState;
    clarification: string | null;
    supersedesResponseId: EntityId<'questionnaire-response'> | null;
    version: number;
  }> | null;
}>;

export type PrivateRequirement = Readonly<{
  id: EntityId<'requirement'>;
  key: string;
  statement: string;
  rationale: string;
  acceptanceCriteria: string;
  priority: RequirementPriority;
  ownerName: string;
  ownerStakeholderId: EntityId<'stakeholder'>;
  sourceResponseId: EntityId<'questionnaire-response'>;
  sourceQuestion: string;
  version: number;
}>;

export type PrivateDiscoveryWorkspace = Readonly<{
  projectId: EntityId<'implementation-project'>;
  projectName: string;
  questions: readonly PrivateDiscoveryQuestion[];
  requirements: readonly PrivateRequirement[];
  stakeholders: readonly PrivateStakeholder[];
}>;

export type PrivateScopeItem = Readonly<{
  id: EntityId<'scope-item'>;
  key: string;
  type: ScopeItemType;
  statement: string;
  ownerStakeholderId: EntityId<'stakeholder'> | null;
  ownerName: string | null;
  ownerException: string | null;
  version: number;
}>;

export type PrivateScopeWorkspace = Readonly<{
  projectId: EntityId<'implementation-project'>;
  projectName: string;
  currentBaseline: Readonly<{
    id: EntityId<'scope-baseline'>;
    versionNumber: number;
    status: 'draft' | 'published' | 'superseded';
    version: number;
  }>;
  history: readonly Readonly<{
    id: EntityId<'scope-baseline'>;
    versionNumber: number;
    status: 'draft' | 'published' | 'superseded';
    publishedAt: IsoTimestamp | null;
  }>[];
  items: readonly PrivateScopeItem[];
  stakeholders: readonly PrivateStakeholder[];
}>;

type MutationContext = Readonly<{
  workspaceId: WorkspaceId;
  projectId: EntityId<'implementation-project'>;
  actorUserId: EntityId<'user'>;
  auditEventId: EntityId<'audit-event'>;
  correlationId: CorrelationId;
  occurredAt: IsoTimestamp;
}>;

export type SaveResponseInput = MutationContext &
  Readonly<{
    questionId: EntityId<'questionnaire-question'>;
    currentResponseId: EntityId<'questionnaire-response'> | null;
    nextResponseId: EntityId<'questionnaire-response'>;
    expectedVersion: number;
    answer: string;
    clarification: string | null;
    intent: 'save' | 'submit' | 'clarify' | 'confirm';
  }>;

export type SaveRequirementInput = MutationContext &
  Readonly<{
    requirementId: EntityId<'requirement'>;
    expectedVersion: number;
    key: string;
    statement: string;
    rationale: string;
    acceptanceCriteria: string;
    priority: RequirementPriority;
    ownerStakeholderId: EntityId<'stakeholder'>;
    sourceResponseId: EntityId<'questionnaire-response'>;
  }>;

export type SaveScopeItemInput = MutationContext &
  Readonly<{
    baselineId: EntityId<'scope-baseline'>;
    scopeItemId: EntityId<'scope-item'>;
    expectedVersion: number;
    key: string;
    type: ScopeItemType;
    statement: string;
    ownerStakeholderId: EntityId<'stakeholder'> | null;
    ownerException: string | null;
  }>;

export type PublishScopeInput = MutationContext &
  Readonly<{
    baselineId: EntityId<'scope-baseline'>;
    expectedVersion: number;
  }>;

export type OpenNextScopeInput = MutationContext &
  Readonly<{
    currentBaselineId: EntityId<'scope-baseline'>;
    currentVersionNumber: number;
    expectedVersion: number;
    nextBaselineId: EntityId<'scope-baseline'>;
  }>;

export type WorkflowMutationResult =
  | Readonly<{ ok: true }>
  | Readonly<{
      ok: false;
      reason:
        | 'forbidden'
        | 'invalid-transition'
        | 'missing-source'
        | 'not-found'
        | 'validation-error'
        | 'version-conflict';
    }>;

export interface PrivateWorkflowsRepository {
  loadDiscovery(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
  ): Promise<PrivateDiscoveryWorkspace | null>;
  saveResponse(input: SaveResponseInput): Promise<WorkflowMutationResult>;
  saveRequirement(input: SaveRequirementInput): Promise<WorkflowMutationResult>;
  loadScope(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
  ): Promise<PrivateScopeWorkspace | null>;
  saveScopeItem(input: SaveScopeItemInput): Promise<WorkflowMutationResult>;
  publishScope(input: PublishScopeInput): Promise<WorkflowMutationResult>;
  openNextScope(input: OpenNextScopeInput): Promise<WorkflowMutationResult>;
}
