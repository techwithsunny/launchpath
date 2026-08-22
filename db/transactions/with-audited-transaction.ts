import type { WorkspaceScope } from '../../domain/contracts';
import type { AuditedMutationEvent } from '../../modules/audit/repository';
import type { ProjectRepository } from '../../modules/projects/repository';
import type { LaunchPathDatabase } from '../client';
import { PostgresAuditRepository } from '../repositories/audit-repository';
import { PostgresProjectRepository } from '../repositories/project-repository';

export type AuditedUnitOfWork = Readonly<{
  projects: ProjectRepository;
}>;

export type AuditedTransactionInput<
  Entity extends string,
  Value,
> = WorkspaceScope &
  Readonly<{
    database: LaunchPathDatabase;
    event: AuditedMutationEvent<Entity>;
    mutate: (repositories: AuditedUnitOfWork) => Promise<Value>;
  }>;

export async function withAuditedTransaction<Entity extends string, Value>(
  input: AuditedTransactionInput<Entity, Value>,
): Promise<Value> {
  return input.database.transaction(async (transaction) => {
    const projects = new PostgresProjectRepository(transaction);
    const audit = new PostgresAuditRepository(transaction);
    const value = await input.mutate({ projects });

    await audit.append({
      ...input.event,
      workspaceId: input.workspaceId,
    });

    return value;
  });
}
