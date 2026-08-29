import type {
  CorrelationId,
  EntityId,
  IsoTimestamp,
  WorkspaceId,
} from '../../domain/contracts';
import type {
  MappingPreviewRow,
  TargetFieldDefinition,
  TargetObjectKey,
  VersionedRule,
} from '../../domain/versioned-mapping';

export type PrivateTargetSchema = Readonly<{
  id: EntityId<'target-object'>;
  key: TargetObjectKey;
  name: string;
  versionNumber: number;
  status: 'draft' | 'published' | 'superseded';
  publishedAt: string | null;
  fields: readonly TargetFieldDefinition[];
  version: number;
}>;

export type PrivateMappingSet = Readonly<{
  id: EntityId<'mapping-set'>;
  name: string;
  targetObjectId: EntityId<'target-object'>;
  targetObjectKey: TargetObjectKey;
  targetSchemaVersion: number;
  dataUploadId: EntityId<'data-upload'>;
  uploadChecksum: string;
  versionNumber: number;
  status: 'draft' | 'published' | 'superseded';
  publishedAt: string | null;
  rules: readonly VersionedRule[];
  version: number;
}>;

export type PrivateMappingPreviewPins = Readonly<{
  uploadId: EntityId<'data-upload'>;
  uploadStatus: string;
  uploadVersion: number;
  uploadExpiresAt: string;
  storageKey: string;
  uploadChecksum: string;
  mappingSetId: EntityId<'mapping-set'>;
  mappingStatus: PrivateMappingSet['status'];
  mappingVersion: number;
  mappingRecordVersion: number;
  targetObjectId: EntityId<'target-object'>;
  targetSchemaStatus: PrivateTargetSchema['status'];
  targetSchemaVersion: number;
  targetSchemaRecordVersion: number;
}>;

export type PrivateMappingPreviewSource = Readonly<{
  storageKey: string;
  uploadChecksum: string;
  mapping: PrivateMappingSet;
  pins: PrivateMappingPreviewPins;
}>;

export function previewSourcePinsAreCurrent(
  expected: PrivateMappingPreviewPins,
  current: PrivateMappingPreviewPins,
  now: Date,
): boolean {
  return (
    current.uploadStatus === 'validated' &&
    new Date(current.uploadExpiresAt).getTime() > now.getTime() &&
    current.uploadId === expected.uploadId &&
    current.uploadVersion === expected.uploadVersion &&
    current.uploadExpiresAt === expected.uploadExpiresAt &&
    current.storageKey === expected.storageKey &&
    current.uploadChecksum === expected.uploadChecksum &&
    current.mappingSetId === expected.mappingSetId &&
    current.mappingStatus === expected.mappingStatus &&
    current.mappingVersion === expected.mappingVersion &&
    current.mappingRecordVersion === expected.mappingRecordVersion &&
    current.targetObjectId === expected.targetObjectId &&
    current.targetSchemaStatus === expected.targetSchemaStatus &&
    current.targetSchemaVersion === expected.targetSchemaVersion &&
    current.targetSchemaRecordVersion === expected.targetSchemaRecordVersion
  );
}

export type PrivateMappingWorkspace = Readonly<{
  projectId: EntityId<'implementation-project'>;
  projectName: string;
  uploads: readonly Readonly<{
    id: EntityId<'data-upload'>;
    safeFilename: string;
    checksum: string;
    rowCount: number;
    expiresAt: string;
  }>[];
  schemas: readonly PrivateTargetSchema[];
  mappings: readonly PrivateMappingSet[];
}>;

type MutationContext = Readonly<{
  workspaceId: WorkspaceId;
  projectId: EntityId<'implementation-project'>;
  actorUserId: EntityId<'user'>;
  auditEventId: EntityId<'audit-event'>;
  correlationId: CorrelationId;
  occurredAt: IsoTimestamp;
}>;

export type MappingMutationResult =
  | Readonly<{ ok: true }>
  | Readonly<{
      ok: false;
      reason:
        | 'canonical-project'
        | 'inaccessible-reference'
        | 'invalid-rule'
        | 'invalid-state'
        | 'missing-field'
        | 'not-found'
        | 'upload-unavailable'
        | 'validation-error'
        | 'version-conflict';
    }>;

export interface PrivateMappingRepository {
  load(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
  ): Promise<PrivateMappingWorkspace | null>;

  createSchemaDraft(
    input: MutationContext &
      Readonly<{
        schemaId: EntityId<'target-object'>;
        key: TargetObjectKey;
        name: string;
        expectedProjectVersion: number;
      }>,
  ): Promise<MappingMutationResult>;
  saveSchemaDraft(
    input: MutationContext &
      Readonly<{
        schemaId: EntityId<'target-object'>;
        expectedVersion: number;
        name: string;
        fields: readonly TargetFieldDefinition[];
      }>,
  ): Promise<MappingMutationResult>;
  publishSchema(
    input: MutationContext &
      Readonly<{
        schemaId: EntityId<'target-object'>;
        expectedVersion: number;
      }>,
  ): Promise<MappingMutationResult>;
  cloneSchema(
    input: MutationContext &
      Readonly<{
        sourceSchemaId: EntityId<'target-object'>;
        schemaId: EntityId<'target-object'>;
      }>,
  ): Promise<MappingMutationResult>;

  createMappingDraft(
    input: MutationContext &
      Readonly<{
        mappingSetId: EntityId<'mapping-set'>;
        name: string;
        targetObjectId: EntityId<'target-object'>;
        dataUploadId: EntityId<'data-upload'>;
      }>,
  ): Promise<MappingMutationResult>;
  saveMappingRule(
    input: MutationContext &
      Readonly<{
        mappingSetId: EntityId<'mapping-set'>;
        mappingRuleId: EntityId<'mapping-rule'>;
        expectedVersion: number;
        targetFieldKey: string;
        kind: VersionedRule['rule']['kind'];
        configuration: unknown;
      }>,
  ): Promise<MappingMutationResult>;
  removeMappingRule(
    input: MutationContext &
      Readonly<{
        mappingSetId: EntityId<'mapping-set'>;
        expectedVersion: number;
        targetFieldKey: string;
      }>,
  ): Promise<MappingMutationResult>;
  publishMapping(
    input: MutationContext &
      Readonly<{
        mappingSetId: EntityId<'mapping-set'>;
        expectedVersion: number;
        sourceFields: readonly string[];
      }>,
  ): Promise<MappingMutationResult>;
  cloneMapping(
    input: MutationContext &
      Readonly<{
        sourceMappingSetId: EntityId<'mapping-set'>;
        mappingSetId: EntityId<'mapping-set'>;
      }>,
  ): Promise<MappingMutationResult>;

  loadPreviewSource(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    mappingSetId: EntityId<'mapping-set'>,
    expectedVersion: number,
  ): Promise<PrivateMappingPreviewSource | null>;
  revalidatePreviewSource(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
    expected: PrivateMappingPreviewSource,
  ): Promise<boolean>;
}

export type PrivateMappingPreviewState = Readonly<{
  mappingSetId: string;
  rows: readonly MappingPreviewRow[];
  uploadChecksum: string;
  targetSchemaVersion: number;
  mappingVersion: number;
  mappingRecordVersion: number;
  transformPolicyVersion: 1;
}>;
