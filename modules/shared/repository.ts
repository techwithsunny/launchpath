import type { EntityId, WorkspaceScope } from '../../domain/contracts';

export interface WorkspaceScopedReader<Record, Entity extends string> {
  findById(scope: WorkspaceScope, id: EntityId<Entity>): Promise<Record | null>;
}
