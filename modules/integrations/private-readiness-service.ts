import {
  executePrivateIntegrationMockCheck,
  privateIntegrationCheckTypes,
} from '../../domain/integration-readiness';
import type {
  EntityId,
  IsoTimestamp,
  WorkspaceId,
} from '../../domain/contracts';
import { privateIntegrationEvidenceDigest } from './private-readiness-digest';
import type {
  PrivateIntegrationMutationContext,
  PrivateIntegrationMutationResult,
  PrivateIntegrationReadinessRepository,
} from './private-readiness-repository';

export class PrivateIntegrationReadinessService {
  constructor(
    private readonly repository: PrivateIntegrationReadinessRepository,
  ) {}

  async runAllChecks(
    input: PrivateIntegrationMutationContext &
      Readonly<{
        integrationId: EntityId<'private-integration-plan'>;
        expectedVersion: number;
        completedAt: IsoTimestamp;
        runIdFor: (
          checkType: (typeof privateIntegrationCheckTypes)[number],
        ) => EntityId<'private-integration-run'>;
      }>,
  ): Promise<PrivateIntegrationMutationResult> {
    const source = await this.repository.loadRunSource(
      input.workspaceId,
      input.projectId,
      input.integrationId,
      input.expectedVersion,
    );
    if (source === null) return { ok: false, reason: 'not-found' };

    const runs = privateIntegrationCheckTypes.map((checkType) => {
      const result = executePrivateIntegrationMockCheck(
        checkType,
        source.plan,
        source.pins,
      );
      return {
        id: input.runIdFor(checkType),
        checkType,
        outcome: result.outcome,
        attempts: result.attempts,
        evidenceCode: result.evidenceCode,
        evidenceDigest: privateIntegrationEvidenceDigest({
          integrationId: source.integrationId,
          checkType,
          outcome: result.outcome,
          attempts: result.attempts,
          evidenceCode: result.evidenceCode,
          planSnapshotDigest: source.planSnapshotDigest,
          pins: source.pins,
        }),
      };
    });

    return this.repository.commitRuns({
      workspaceId: input.workspaceId as WorkspaceId,
      projectId: input.projectId,
      actorUserId: input.actorUserId,
      auditEventId: input.auditEventId,
      correlationId: input.correlationId,
      occurredAt: input.occurredAt,
      source,
      expectedVersion: input.expectedVersion,
      completedAt: input.completedAt,
      runs,
    });
  }
}
