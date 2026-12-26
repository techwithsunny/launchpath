import type { ProjectPhase } from '../../domain/states';
import type {
  CorrelationId,
  EntityId,
  IsoTimestamp,
  WorkspaceId,
} from '../../domain/contracts';

export type PublishedTemplateChoice = Readonly<{
  id: EntityId<'project-template-version'>;
  templateName: string;
  versionNumber: number;
  workstreamCount: number;
  questionCount: number;
  scopeItemCount: number;
}>;

export type PrivateProjectSummary = Readonly<{
  id: EntityId<'implementation-project'>;
  workspaceId: WorkspaceId;
  slug: string;
  name: string;
  customerName: string;
  objective: string;
  phase: ProjectPhase;
  targetGoLiveDate: string | null;
  version: number;
  templateName: string;
  templateVersion: number;
  workstreamCount: number;
  questionCount: number;
  scopeItemCount: number;
}>;

export type CreatePrivateProjectInput = Readonly<{
  workspaceId: WorkspaceId;
  actorUserId: EntityId<'user'>;
  projectId: EntityId<'implementation-project'>;
  customerId: EntityId<'customer'>;
  implementationOwnerId: EntityId<'stakeholder'>;
  customerOwnerId: EntityId<'stakeholder'>;
  questionnaireTemplateId: EntityId<'questionnaire-template'>;
  questionnaireRunId: EntityId<'questionnaire-run'>;
  baselineId: EntityId<'scope-baseline'>;
  auditEventId: EntityId<'audit-event'>;
  correlationId: CorrelationId;
  templateVersionId: EntityId<'project-template-version'>;
  slug: string;
  name: string;
  objective: string;
  customerName: string;
  implementationOwnerName: string;
  customerOwnerName: string;
  targetGoLiveDate: string | null;
  occurredAt: IsoTimestamp;
}>;

export type CreatePrivateProjectResult =
  | Readonly<{ ok: true; project: PrivateProjectSummary }>
  | Readonly<{
      ok: false;
      reason: 'template-unavailable' | 'slug-taken';
    }>;

export interface PrivateProjectRepository {
  listPublishedTemplates(
    workspaceId: WorkspaceId,
  ): Promise<readonly PublishedTemplateChoice[]>;
  list(workspaceId: WorkspaceId): Promise<readonly PrivateProjectSummary[]>;
  findBySlug(
    workspaceId: WorkspaceId,
    slug: string,
  ): Promise<PrivateProjectSummary | null>;
  createFromTemplate(
    input: CreatePrivateProjectInput,
  ): Promise<CreatePrivateProjectResult>;
}
