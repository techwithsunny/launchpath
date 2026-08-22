import { and, eq, sql } from 'drizzle-orm';

import {
  entityId,
  isoTimestamp,
  optimisticVersion,
} from '../../domain/contracts';
import {
  failure,
  success,
  versionConflict,
  type DomainResult,
} from '../../domain/errors';
import type {
  ProjectRecord,
  ProjectRepository,
  UpdateProjectPhase,
} from '../../modules/projects/repository';
import type { LaunchPathDatabase } from '../client';
import { implementationProjects } from '../schema';

type ProjectDatabaseExecutor = Pick<LaunchPathDatabase, 'select' | 'update'>;
type ProjectRow = typeof implementationProjects.$inferSelect;

function toProjectRecord(row: ProjectRow): ProjectRecord {
  return {
    id: entityId<'implementation-project'>(row.id),
    workspaceId: entityId<'workspace'>(row.workspaceId),
    customerId: entityId<'customer'>(row.customerId),
    name: row.name,
    objective: row.objective,
    phase: row.phase,
    targetGoLiveDate: row.targetGoLiveDate,
    isCanonicalSeed: row.isCanonicalSeed,
    createdAt: isoTimestamp(row.createdAt.toISOString()),
    updatedAt: isoTimestamp(row.updatedAt.toISOString()),
    version: optimisticVersion(row.version),
  };
}

export class PostgresProjectRepository implements ProjectRepository {
  constructor(private readonly database: ProjectDatabaseExecutor) {}

  async findById(
    scope: Parameters<ProjectRepository['findById']>[0],
    id: Parameters<ProjectRepository['findById']>[1],
  ): Promise<ProjectRecord | null> {
    const [row] = await this.database
      .select()
      .from(implementationProjects)
      .where(
        and(
          eq(implementationProjects.workspaceId, scope.workspaceId),
          eq(implementationProjects.id, id),
        ),
      )
      .limit(1);

    return row === undefined ? null : toProjectRecord(row);
  }

  async updatePhase(
    input: UpdateProjectPhase,
  ): Promise<DomainResult<ProjectRecord>> {
    const [updated] = await this.database
      .update(implementationProjects)
      .set({
        phase: input.phase,
        updatedAt: new Date(input.updatedAt),
        version: sql`${implementationProjects.version} + 1`,
      })
      .where(
        and(
          eq(implementationProjects.workspaceId, input.workspaceId),
          eq(implementationProjects.id, input.projectId),
          eq(implementationProjects.version, input.expectedVersion),
          eq(implementationProjects.isCanonicalSeed, false),
        ),
      )
      .returning();

    if (updated !== undefined) {
      return success(toProjectRecord(updated));
    }

    const [existing] = await this.database
      .select({
        version: implementationProjects.version,
        isCanonicalSeed: implementationProjects.isCanonicalSeed,
      })
      .from(implementationProjects)
      .where(
        and(
          eq(implementationProjects.workspaceId, input.workspaceId),
          eq(implementationProjects.id, input.projectId),
        ),
      )
      .limit(1);

    if (existing === undefined || existing.isCanonicalSeed) {
      return failure(
        'forbidden',
        'The project is unavailable for mutation in this workspace.',
      );
    }

    return versionConflict(
      input.expectedVersion,
      optimisticVersion(existing.version),
    );
  }
}
