import type {
  EntityId,
  IsoTimestamp,
  WorkspaceId,
} from '../../domain/contracts';
import type {
  ProjectTemplateContent,
  ProjectTemplateStatus,
} from '../../domain/project-template';

export type ProjectTemplateRecord = Readonly<{
  id: EntityId<'project-template'>;
  workspaceId: WorkspaceId;
  slug: string;
  name: string;
  description: string;
  status: ProjectTemplateStatus;
  draftContent: ProjectTemplateContent;
  latestPublishedVersion: number | null;
  version: number;
}>;

export type ProjectTemplateVersionRecord = Readonly<{
  id: EntityId<'project-template-version'>;
  workspaceId: WorkspaceId;
  templateId: EntityId<'project-template'>;
  versionNumber: number;
  name: string;
  description: string;
  content: ProjectTemplateContent;
  publishedAt: IsoTimestamp;
}>;

type EventInput = Readonly<{
  actorUserId: EntityId<'user'>;
  eventId: EntityId<'workspace-access-event'>;
  occurredAt: IsoTimestamp;
}>;

export type CreateTemplateInput = EventInput &
  Readonly<{
    id: EntityId<'project-template'>;
    workspaceId: WorkspaceId;
    slug: string;
    name: string;
    description: string;
    content: ProjectTemplateContent;
  }>;

export type UpdateTemplateInput = EventInput &
  Readonly<{
    workspaceId: WorkspaceId;
    templateId: EntityId<'project-template'>;
    expectedVersion: number;
    name: string;
    description: string;
    content: ProjectTemplateContent;
  }>;

export type PublishTemplateInput = EventInput &
  Readonly<{
    workspaceId: WorkspaceId;
    templateId: EntityId<'project-template'>;
    versionId: EntityId<'project-template-version'>;
    expectedVersion: number;
  }>;

export type RetireTemplateInput = EventInput &
  Readonly<{
    workspaceId: WorkspaceId;
    templateId: EntityId<'project-template'>;
    expectedVersion: number;
  }>;

export type CloneTemplateInput = CreateTemplateInput &
  Readonly<{
    sourceTemplateId: EntityId<'project-template'>;
    sourceVersionNumber: number;
  }>;

export type TemplateMutationResult =
  | Readonly<{ ok: true; template: ProjectTemplateRecord }>
  | Readonly<{
      ok: false;
      reason:
        | 'not-found'
        | 'slug-taken'
        | 'version-conflict'
        | 'retired-template'
        | 'nothing-to-publish';
    }>;

export type PublishTemplateResult =
  | Readonly<{
      ok: true;
      template: ProjectTemplateRecord;
      publishedVersion: ProjectTemplateVersionRecord;
    }>
  | Exclude<TemplateMutationResult, { ok: true }>;

export interface ProjectTemplateRepository {
  list(workspaceId: WorkspaceId): Promise<readonly ProjectTemplateRecord[]>;
  findBySlug(
    workspaceId: WorkspaceId,
    slug: string,
  ): Promise<ProjectTemplateRecord | null>;
  listVersions(
    workspaceId: WorkspaceId,
    templateId: EntityId<'project-template'>,
  ): Promise<readonly ProjectTemplateVersionRecord[]>;
  createDraft(input: CreateTemplateInput): Promise<TemplateMutationResult>;
  updateDraft(input: UpdateTemplateInput): Promise<TemplateMutationResult>;
  publish(input: PublishTemplateInput): Promise<PublishTemplateResult>;
  retire(input: RetireTemplateInput): Promise<TemplateMutationResult>;
  cloneVersion(input: CloneTemplateInput): Promise<TemplateMutationResult>;
}
