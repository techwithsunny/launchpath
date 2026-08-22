import type {
  EntityId,
  IsoTimestamp,
  OptimisticVersion,
  VersionedRecord,
  WorkspaceScope,
} from '../../domain/contracts';
import type { DomainResult } from '../../domain/errors';
import type { ProjectPhase } from '../../domain/states';
import type { WorkspaceScopedReader } from '../shared/repository';

export type ProjectRecord = VersionedRecord<'implementation-project'> &
  Readonly<{
    customerId: EntityId<'customer'>;
    name: string;
    objective: string;
    phase: ProjectPhase;
    targetGoLiveDate: string | null;
    isCanonicalSeed: boolean;
  }>;

export type UpdateProjectPhase = WorkspaceScope &
  Readonly<{
    projectId: EntityId<'implementation-project'>;
    expectedVersion: OptimisticVersion;
    phase: ProjectPhase;
    updatedAt: IsoTimestamp;
  }>;

export interface ProjectRepository extends WorkspaceScopedReader<
  ProjectRecord,
  'implementation-project'
> {
  updatePhase(input: UpdateProjectPhase): Promise<DomainResult<ProjectRecord>>;
}
