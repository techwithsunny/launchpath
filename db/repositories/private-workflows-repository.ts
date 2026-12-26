import { and, asc, desc, eq, sql } from 'drizzle-orm';

import {
  entityId,
  isoTimestamp,
  type EntityId,
  type WorkspaceId,
} from '../../domain/contracts';
import { createRequirementFromResponse } from '../../domain/discovery';
import { deterministicId } from '../../domain/determinism';
import { validateScopeOwnership } from '../../domain/scope-control';
import { transitionResponseState } from '../../domain/transitions';
import type {
  PrivateDiscoveryWorkspace,
  PrivateScopeWorkspace,
  PrivateWorkflowsRepository,
  WorkflowMutationResult,
} from '../../modules/projects/private-workflows-repository';
import { loadAssuranceRecords } from '../assurance/records';
import type { LaunchPathDatabase } from '../client';
import { addNotices } from '../workspaces/notices';
import {
  auditEvents,
  implementationProjects,
  questionnaireQuestions,
  questionnaireResponses,
  questionnaireRuns,
  requirements,
  scopeBaselines,
  scopeItems,
  stakeholders,
} from '../schema';
import { confirmMember } from '../workspaces/active-member';

type Transaction = Parameters<
  Parameters<LaunchPathDatabase['transaction']>[0]
>[0];

async function privateProjectExists(
  transaction: Transaction,
  workspaceId: WorkspaceId,
  projectId: EntityId<'implementation-project'>,
) {
  const [project] = await transaction
    .select({ id: implementationProjects.id })
    .from(implementationProjects)
    .where(
      and(
        eq(implementationProjects.workspaceId, workspaceId),
        eq(implementationProjects.id, projectId),
        eq(implementationProjects.isCanonicalSeed, false),
      ),
    )
    .limit(1);
  return project !== undefined;
}

async function addAudit(
  transaction: Transaction,
  input: Readonly<{
    workspaceId: WorkspaceId;
    projectId: EntityId<'implementation-project'>;
    actorUserId: EntityId<'user'>;
    auditEventId: EntityId<'audit-event'>;
    correlationId: string;
    occurredAt: string;
    action: string;
    entityType: string;
    entityId: string;
    status?: string;
    version?: number;
  }>,
) {
  await confirmMember(
    transaction,
    input.workspaceId,
    input.actorUserId,
    input.action,
  );
  await transaction.insert(auditEvents).values({
    id: input.auditEventId,
    workspaceId: input.workspaceId,
    projectId: input.projectId,
    actorId: input.actorUserId,
    actorKind: 'authenticated-member',
    occurredAt: new Date(input.occurredAt),
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    correlationId: input.correlationId,
    source: 'application',
    afterSummary: {
      ...(input.status === undefined ? {} : { status: input.status }),
      ...(input.version === undefined ? {} : { version: input.version }),
    },
  });
}

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  if ('code' in error && error.code === '23505') return true;
  return 'cause' in error && isUniqueViolation(error.cause);
}

export class PostgresPrivateWorkflowsRepository implements PrivateWorkflowsRepository {
  constructor(private readonly database: LaunchPathDatabase) {}

  async loadDiscovery(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
  ): Promise<PrivateDiscoveryWorkspace | null> {
    const [project] = await this.database
      .select({
        id: implementationProjects.id,
        name: implementationProjects.name,
      })
      .from(implementationProjects)
      .where(
        and(
          eq(implementationProjects.workspaceId, workspaceId),
          eq(implementationProjects.id, projectId),
          eq(implementationProjects.isCanonicalSeed, false),
        ),
      )
      .limit(1);
    if (project === undefined) return null;

    const questionRows = await this.database
      .select({
        id: questionnaireQuestions.id,
        prompt: questionnaireQuestions.prompt,
        sortOrder: questionnaireQuestions.sortOrder,
      })
      .from(questionnaireRuns)
      .innerJoin(
        questionnaireQuestions,
        and(
          eq(questionnaireQuestions.workspaceId, questionnaireRuns.workspaceId),
          eq(questionnaireQuestions.templateId, questionnaireRuns.templateId),
        ),
      )
      .where(
        and(
          eq(questionnaireRuns.workspaceId, workspaceId),
          eq(questionnaireRuns.projectId, projectId),
        ),
      )
      .orderBy(asc(questionnaireQuestions.sortOrder));
    const responseRows = await this.database
      .select()
      .from(questionnaireResponses)
      .where(
        and(
          eq(questionnaireResponses.workspaceId, workspaceId),
          eq(questionnaireResponses.projectId, projectId),
        ),
      )
      .orderBy(
        desc(questionnaireResponses.respondedAt),
        desc(questionnaireResponses.id),
      );
    const latestByQuestion = new Map<string, (typeof responseRows)[number]>();
    for (const response of responseRows) {
      if (!latestByQuestion.has(response.questionId)) {
        latestByQuestion.set(response.questionId, response);
      }
    }

    const stakeholderRows = await this.database
      .select()
      .from(stakeholders)
      .where(
        and(
          eq(stakeholders.workspaceId, workspaceId),
          eq(stakeholders.projectId, projectId),
        ),
      )
      .orderBy(asc(stakeholders.name));
    const requirementRows = await this.database
      .select({
        id: requirements.id,
        key: requirements.key,
        statement: requirements.statement,
        rationale: requirements.rationale,
        acceptanceCriteria: requirements.acceptanceCriteria,
        priority: requirements.priority,
        ownerStakeholderId: requirements.ownerStakeholderId,
        ownerName: stakeholders.name,
        sourceResponseId: requirements.sourceResponseId,
        sourceQuestion: questionnaireQuestions.prompt,
        version: requirements.version,
      })
      .from(requirements)
      .innerJoin(
        stakeholders,
        and(
          eq(stakeholders.workspaceId, requirements.workspaceId),
          eq(stakeholders.projectId, requirements.projectId),
          eq(stakeholders.id, requirements.ownerStakeholderId),
        ),
      )
      .innerJoin(
        questionnaireResponses,
        and(
          eq(questionnaireResponses.workspaceId, requirements.workspaceId),
          eq(questionnaireResponses.projectId, requirements.projectId),
          eq(questionnaireResponses.id, requirements.sourceResponseId),
        ),
      )
      .innerJoin(
        questionnaireQuestions,
        and(
          eq(
            questionnaireQuestions.workspaceId,
            questionnaireResponses.workspaceId,
          ),
          eq(questionnaireQuestions.id, questionnaireResponses.questionId),
        ),
      )
      .where(
        and(
          eq(requirements.workspaceId, workspaceId),
          eq(requirements.projectId, projectId),
        ),
      )
      .orderBy(asc(requirements.key));

    return {
      projectId: entityId<'implementation-project'>(project.id),
      projectName: project.name,
      questions: questionRows.map((question) => {
        const response = latestByQuestion.get(question.id);
        return {
          id: entityId<'questionnaire-question'>(question.id),
          prompt: question.prompt,
          sortOrder: question.sortOrder,
          response:
            response === undefined
              ? null
              : {
                  id: entityId<'questionnaire-response'>(response.id),
                  answer: response.answer,
                  status: response.status,
                  clarification: response.clarification,
                  supersedesResponseId:
                    response.supersedesResponseId === null
                      ? null
                      : entityId<'questionnaire-response'>(
                          response.supersedesResponseId,
                        ),
                  version: response.version,
                },
        };
      }),
      requirements: requirementRows.map((requirement) => ({
        ...requirement,
        id: entityId<'requirement'>(requirement.id),
        ownerStakeholderId: entityId<'stakeholder'>(
          requirement.ownerStakeholderId,
        ),
        sourceResponseId: entityId<'questionnaire-response'>(
          requirement.sourceResponseId,
        ),
      })),
      stakeholders: stakeholderRows.map((stakeholder) => ({
        id: entityId<'stakeholder'>(stakeholder.id),
        name: stakeholder.name,
        role: stakeholder.role,
      })),
    };
  }

  async saveResponse(
    input: Parameters<PrivateWorkflowsRepository['saveResponse']>[0],
  ): Promise<WorkflowMutationResult> {
    return this.database.transaction(async (transaction) => {
      if (
        !(await privateProjectExists(
          transaction,
          input.workspaceId,
          input.projectId,
        ))
      ) {
        return { ok: false, reason: 'forbidden' };
      }
      const [question] = await transaction
        .select({
          id: questionnaireQuestions.id,
          runId: questionnaireRuns.id,
        })
        .from(questionnaireRuns)
        .innerJoin(
          questionnaireQuestions,
          and(
            eq(
              questionnaireQuestions.workspaceId,
              questionnaireRuns.workspaceId,
            ),
            eq(questionnaireQuestions.templateId, questionnaireRuns.templateId),
          ),
        )
        .where(
          and(
            eq(questionnaireRuns.workspaceId, input.workspaceId),
            eq(questionnaireRuns.projectId, input.projectId),
            eq(questionnaireQuestions.id, input.questionId),
          ),
        )
        .limit(1);
      if (question === undefined) return { ok: false, reason: 'not-found' };
      if (input.answer.trim().length === 0) {
        return { ok: false, reason: 'validation-error' };
      }

      const at = new Date(input.occurredAt);
      let responseId = input.nextResponseId;
      let nextStatus:
        'draft' | 'submitted' | 'clarification-needed' | 'confirmed';
      let nextVersion = 1;
      if (input.currentResponseId === null) {
        if (
          input.expectedVersion !== 0 ||
          !['save', 'submit'].includes(input.intent)
        ) {
          return { ok: false, reason: 'version-conflict' };
        }
        nextStatus = input.intent === 'submit' ? 'submitted' : 'draft';
        await transaction.insert(questionnaireResponses).values({
          id: input.nextResponseId,
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          runId: question.runId,
          questionId: input.questionId,
          answer: input.answer.trim(),
          status: nextStatus,
          clarification: null,
          respondedAt: at,
          createdAt: at,
          updatedAt: at,
        });
      } else {
        const [current] = await transaction
          .select()
          .from(questionnaireResponses)
          .where(
            and(
              eq(questionnaireResponses.workspaceId, input.workspaceId),
              eq(questionnaireResponses.projectId, input.projectId),
              eq(questionnaireResponses.questionId, input.questionId),
              eq(questionnaireResponses.id, input.currentResponseId),
            ),
          )
          .for('update')
          .limit(1);
        if (current === undefined) return { ok: false, reason: 'not-found' };
        if (current.version !== input.expectedVersion) {
          return { ok: false, reason: 'version-conflict' };
        }

        if (current.status === 'confirmed') {
          if (!['save', 'submit'].includes(input.intent)) {
            return { ok: false, reason: 'invalid-transition' };
          }
          const supersede = transitionResponseState('confirmed', 'superseded');
          if (!supersede.ok) return { ok: false, reason: 'invalid-transition' };
          await transaction
            .update(questionnaireResponses)
            .set({
              status: 'superseded',
              updatedAt: at,
              version: sql`${questionnaireResponses.version} + 1`,
            })
            .where(
              and(
                eq(questionnaireResponses.id, current.id),
                eq(questionnaireResponses.version, current.version),
              ),
            );
          nextStatus = input.intent === 'submit' ? 'submitted' : 'draft';
          await transaction.insert(questionnaireResponses).values({
            id: input.nextResponseId,
            workspaceId: input.workspaceId,
            projectId: input.projectId,
            runId: current.runId,
            questionId: input.questionId,
            answer: input.answer.trim(),
            status: nextStatus,
            clarification: null,
            supersedesResponseId: current.id,
            respondedAt: at,
            createdAt: at,
            updatedAt: at,
          });
        } else {
          responseId = entityId<'questionnaire-response'>(current.id);
          if (input.intent === 'save') {
            if (!['draft', 'clarification-needed'].includes(current.status)) {
              return { ok: false, reason: 'invalid-transition' };
            }
            nextStatus = current.status as 'draft' | 'clarification-needed';
          } else {
            const requested =
              input.intent === 'submit'
                ? 'submitted'
                : input.intent === 'clarify'
                  ? 'clarification-needed'
                  : 'confirmed';
            const transition = transitionResponseState(
              current.status,
              requested,
            );
            if (!transition.ok) {
              return { ok: false, reason: 'invalid-transition' };
            }
            if (
              requested === 'clarification-needed' &&
              (input.clarification === null ||
                input.clarification.trim().length === 0)
            ) {
              return { ok: false, reason: 'validation-error' };
            }
            nextStatus = requested;
          }
          const [updated] = await transaction
            .update(questionnaireResponses)
            .set({
              answer: input.answer.trim(),
              status: nextStatus,
              clarification:
                nextStatus === 'clarification-needed'
                  ? input.clarification?.trim()
                  : null,
              confirmedAt: nextStatus === 'confirmed' ? at : null,
              respondedAt: at,
              updatedAt: at,
              version: sql`${questionnaireResponses.version} + 1`,
            })
            .where(
              and(
                eq(questionnaireResponses.id, current.id),
                eq(questionnaireResponses.version, current.version),
              ),
            )
            .returning({ version: questionnaireResponses.version });
          if (updated === undefined)
            return { ok: false, reason: 'version-conflict' };
          nextVersion = updated.version;
        }
      }

      await addAudit(transaction, {
        ...input,
        action: `discovery.response.${nextStatus}`,
        entityType: 'questionnaire-response',
        entityId: responseId,
        status: nextStatus,
        version: nextVersion,
      });
      return { ok: true };
    });
  }

  async saveRequirement(
    input: Parameters<PrivateWorkflowsRepository['saveRequirement']>[0],
  ): Promise<WorkflowMutationResult> {
    try {
      return await this.database.transaction(async (transaction) => {
        if (
          !(await privateProjectExists(
            transaction,
            input.workspaceId,
            input.projectId,
          ))
        ) {
          return { ok: false, reason: 'forbidden' };
        }
        const [source] = await transaction
          .select()
          .from(questionnaireResponses)
          .where(
            and(
              eq(questionnaireResponses.workspaceId, input.workspaceId),
              eq(questionnaireResponses.projectId, input.projectId),
              eq(questionnaireResponses.id, input.sourceResponseId),
            ),
          )
          .for('share')
          .limit(1);
        const [owner] = await transaction
          .select({ id: stakeholders.id })
          .from(stakeholders)
          .where(
            and(
              eq(stakeholders.workspaceId, input.workspaceId),
              eq(stakeholders.projectId, input.projectId),
              eq(stakeholders.id, input.ownerStakeholderId),
            ),
          )
          .limit(1);
        if (source === undefined || owner === undefined) {
          return { ok: false, reason: 'missing-source' };
        }
        const decision = createRequirementFromResponse({
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          source: {
            id: entityId<'questionnaire-response'>(source.id),
            workspaceId: entityId<'workspace'>(source.workspaceId),
            projectId: entityId<'implementation-project'>(source.projectId),
            state: source.status,
            accessible: true,
          },
          draft: {
            statement: input.statement,
            rationale: input.rationale,
            acceptanceCriteria: input.acceptanceCriteria,
            priority: input.priority,
            ownerStakeholderId: input.ownerStakeholderId,
          },
        });
        if (!decision.ok) return { ok: false, reason: 'validation-error' };

        const at = new Date(input.occurredAt);
        const [existing] = await transaction
          .select({ version: requirements.version })
          .from(requirements)
          .where(
            and(
              eq(requirements.workspaceId, input.workspaceId),
              eq(requirements.projectId, input.projectId),
              eq(requirements.id, input.requirementId),
            ),
          )
          .limit(1);
        let storedVersion = 1;
        if (existing === undefined) {
          if (input.expectedVersion !== 0) {
            return { ok: false, reason: 'version-conflict' };
          }
          await transaction.insert(requirements).values({
            id: input.requirementId,
            workspaceId: input.workspaceId,
            projectId: input.projectId,
            key: input.key,
            ...decision.value,
            status: 'confirmed',
            createdAt: at,
            updatedAt: at,
          });
        } else {
          if (existing.version !== input.expectedVersion) {
            return { ok: false, reason: 'version-conflict' };
          }
          const [updated] = await transaction
            .update(requirements)
            .set({
              key: input.key,
              ...decision.value,
              status: 'confirmed',
              updatedAt: at,
              version: sql`${requirements.version} + 1`,
            })
            .where(
              and(
                eq(requirements.id, input.requirementId),
                eq(requirements.version, input.expectedVersion),
              ),
            )
            .returning({ version: requirements.version });
          if (updated === undefined)
            return { ok: false, reason: 'version-conflict' };
          storedVersion = updated.version;
        }
        await addAudit(transaction, {
          ...input,
          action: 'discovery.requirement.saved',
          entityType: 'requirement',
          entityId: input.requirementId,
          status: 'confirmed',
          version: storedVersion,
        });
        return { ok: true };
      });
    } catch (error) {
      if (isUniqueViolation(error))
        return { ok: false, reason: 'validation-error' };
      throw error;
    }
  }

  async loadScope(
    workspaceId: WorkspaceId,
    projectId: EntityId<'implementation-project'>,
  ): Promise<PrivateScopeWorkspace | null> {
    const [project] = await this.database
      .select({
        id: implementationProjects.id,
        name: implementationProjects.name,
      })
      .from(implementationProjects)
      .where(
        and(
          eq(implementationProjects.workspaceId, workspaceId),
          eq(implementationProjects.id, projectId),
          eq(implementationProjects.isCanonicalSeed, false),
        ),
      )
      .limit(1);
    if (project === undefined) return null;

    const baselines = await this.database
      .select()
      .from(scopeBaselines)
      .where(
        and(
          eq(scopeBaselines.workspaceId, workspaceId),
          eq(scopeBaselines.projectId, projectId),
        ),
      )
      .orderBy(desc(scopeBaselines.versionNumber));
    const current = baselines[0];
    if (current === undefined) return null;
    const itemRows = await this.database
      .select({
        id: scopeItems.id,
        key: scopeItems.key,
        type: scopeItems.type,
        statement: scopeItems.statement,
        ownerStakeholderId: scopeItems.ownerStakeholderId,
        ownerName: stakeholders.name,
        ownerException: scopeItems.ownerException,
        version: scopeItems.version,
      })
      .from(scopeItems)
      .leftJoin(
        stakeholders,
        and(
          eq(stakeholders.workspaceId, scopeItems.workspaceId),
          eq(stakeholders.projectId, scopeItems.projectId),
          eq(stakeholders.id, scopeItems.ownerStakeholderId),
        ),
      )
      .where(
        and(
          eq(scopeItems.workspaceId, workspaceId),
          eq(scopeItems.projectId, projectId),
          eq(scopeItems.baselineId, current.id),
        ),
      )
      .orderBy(asc(scopeItems.key));
    const stakeholderRows = await this.database
      .select()
      .from(stakeholders)
      .where(
        and(
          eq(stakeholders.workspaceId, workspaceId),
          eq(stakeholders.projectId, projectId),
        ),
      )
      .orderBy(asc(stakeholders.name));

    return {
      projectId: entityId<'implementation-project'>(project.id),
      projectName: project.name,
      currentBaseline: {
        id: entityId<'scope-baseline'>(current.id),
        versionNumber: current.versionNumber,
        status: current.status,
        version: current.version,
      },
      history: baselines.map((baseline) => ({
        id: entityId<'scope-baseline'>(baseline.id),
        versionNumber: baseline.versionNumber,
        status: baseline.status,
        publishedAt:
          baseline.publishedAt === null
            ? null
            : isoTimestamp(baseline.publishedAt.toISOString()),
      })),
      items: itemRows.map((item) => ({
        ...item,
        id: entityId<'scope-item'>(item.id),
        ownerStakeholderId:
          item.ownerStakeholderId === null
            ? null
            : entityId<'stakeholder'>(item.ownerStakeholderId),
      })),
      stakeholders: stakeholderRows.map((stakeholder) => ({
        id: entityId<'stakeholder'>(stakeholder.id),
        name: stakeholder.name,
        role: stakeholder.role,
      })),
    };
  }

  async saveScopeItem(
    input: Parameters<PrivateWorkflowsRepository['saveScopeItem']>[0],
  ): Promise<WorkflowMutationResult> {
    try {
      return await this.database.transaction(async (transaction) => {
        if (
          !(await privateProjectExists(
            transaction,
            input.workspaceId,
            input.projectId,
          ))
        ) {
          return { ok: false, reason: 'forbidden' };
        }
        const [baseline] = await transaction
          .select({ status: scopeBaselines.status })
          .from(scopeBaselines)
          .where(
            and(
              eq(scopeBaselines.workspaceId, input.workspaceId),
              eq(scopeBaselines.projectId, input.projectId),
              eq(scopeBaselines.id, input.baselineId),
            ),
          )
          .for('update')
          .limit(1);
        if (baseline === undefined || baseline.status !== 'draft') {
          return { ok: false, reason: 'forbidden' };
        }
        if (input.ownerStakeholderId !== null) {
          const [owner] = await transaction
            .select({ id: stakeholders.id })
            .from(stakeholders)
            .where(
              and(
                eq(stakeholders.workspaceId, input.workspaceId),
                eq(stakeholders.projectId, input.projectId),
                eq(stakeholders.id, input.ownerStakeholderId),
              ),
            )
            .limit(1);
          if (owner === undefined)
            return { ok: false, reason: 'validation-error' };
        }
        const ownership = validateScopeOwnership([
          {
            id: input.scopeItemId,
            type: input.type,
            statement: input.statement,
            ownerStakeholderId: input.ownerStakeholderId,
            ownerException: input.ownerException,
          },
        ]);
        if (!ownership.ok || input.statement.trim().length === 0) {
          return { ok: false, reason: 'validation-error' };
        }

        const at = new Date(input.occurredAt);
        let storedVersion = 1;
        const [existing] = await transaction
          .select({ version: scopeItems.version })
          .from(scopeItems)
          .where(
            and(
              eq(scopeItems.workspaceId, input.workspaceId),
              eq(scopeItems.projectId, input.projectId),
              eq(scopeItems.id, input.scopeItemId),
            ),
          )
          .limit(1);
        if (existing === undefined) {
          if (input.expectedVersion !== 0) {
            return { ok: false, reason: 'version-conflict' };
          }
          await transaction.insert(scopeItems).values({
            id: input.scopeItemId,
            workspaceId: input.workspaceId,
            projectId: input.projectId,
            baselineId: input.baselineId,
            key: input.key,
            type: input.type,
            statement: input.statement.trim(),
            ownerStakeholderId: input.ownerStakeholderId,
            ownerException: input.ownerException?.trim() || null,
            createdAt: at,
            updatedAt: at,
          });
        } else {
          if (existing.version !== input.expectedVersion) {
            return { ok: false, reason: 'version-conflict' };
          }
          const [updated] = await transaction
            .update(scopeItems)
            .set({
              key: input.key,
              type: input.type,
              statement: input.statement.trim(),
              ownerStakeholderId: input.ownerStakeholderId,
              ownerException: input.ownerException?.trim() || null,
              updatedAt: at,
              version: sql`${scopeItems.version} + 1`,
            })
            .where(
              and(
                eq(scopeItems.workspaceId, input.workspaceId),
                eq(scopeItems.projectId, input.projectId),
                eq(scopeItems.baselineId, input.baselineId),
                eq(scopeItems.id, input.scopeItemId),
                eq(scopeItems.version, input.expectedVersion),
              ),
            )
            .returning({ version: scopeItems.version });
          if (updated === undefined)
            return { ok: false, reason: 'version-conflict' };
          storedVersion = updated.version;
        }
        await addAudit(transaction, {
          ...input,
          action: 'scope.item.saved',
          entityType: 'scope-item',
          entityId: input.scopeItemId,
          status: 'draft',
          version: storedVersion,
        });
        return { ok: true };
      });
    } catch (error) {
      if (isUniqueViolation(error))
        return { ok: false, reason: 'validation-error' };
      throw error;
    }
  }

  async publishScope(
    input: Parameters<PrivateWorkflowsRepository['publishScope']>[0],
  ): Promise<WorkflowMutationResult> {
    return this.database.transaction(async (transaction) => {
      if (
        !(await privateProjectExists(
          transaction,
          input.workspaceId,
          input.projectId,
        ))
      ) {
        return { ok: false, reason: 'forbidden' };
      }
      const [baseline] = await transaction
        .select({
          status: scopeBaselines.status,
          version: scopeBaselines.version,
        })
        .from(scopeBaselines)
        .where(
          and(
            eq(scopeBaselines.workspaceId, input.workspaceId),
            eq(scopeBaselines.projectId, input.projectId),
            eq(scopeBaselines.id, input.baselineId),
          ),
        )
        .for('update')
        .limit(1);
      if (
        baseline === undefined ||
        baseline.status !== 'draft' ||
        baseline.version !== input.expectedVersion
      ) {
        return { ok: false, reason: 'version-conflict' };
      }
      const itemRows = await transaction
        .select()
        .from(scopeItems)
        .where(
          and(
            eq(scopeItems.workspaceId, input.workspaceId),
            eq(scopeItems.projectId, input.projectId),
            eq(scopeItems.baselineId, input.baselineId),
          ),
        );
      const ownership = validateScopeOwnership(
        itemRows.map((item) => ({
          id: entityId<'scope-item'>(item.id),
          type: item.type,
          statement: item.statement,
          ownerStakeholderId:
            item.ownerStakeholderId === null
              ? null
              : entityId<'stakeholder'>(item.ownerStakeholderId),
          ownerException: item.ownerException,
        })),
      );
      if (!ownership.ok || itemRows.length === 0) {
        return { ok: false, reason: 'validation-error' };
      }
      // Signing takes this lock too, so no signature lands between the read and
      // the publication.
      await transaction
        .select({ id: implementationProjects.id })
        .from(implementationProjects)
        .where(
          and(
            eq(implementationProjects.workspaceId, input.workspaceId),
            eq(implementationProjects.id, input.projectId),
          ),
        )
        .for('update');
      // Every signature that counts now stops counting once this is published.
      const records = await loadAssuranceRecords(transaction, input);
      const active = new Set(
        records?.members
          .filter(({ status }) => status === 'active')
          .map(({ userId }) => userId),
      );
      const signedBefore = (records?.signOffGate.signers ?? [])
        .filter(({ current }) => current)
        .map(({ requirement }) => requirement.userId)
        .filter((userId) => active.has(userId));
      const [updated] = await transaction
        .update(scopeBaselines)
        .set({
          status: 'published',
          publishedAt: new Date(input.occurredAt),
          updatedAt: new Date(input.occurredAt),
          version: sql`${scopeBaselines.version} + 1`,
        })
        .where(
          and(
            eq(scopeBaselines.workspaceId, input.workspaceId),
            eq(scopeBaselines.projectId, input.projectId),
            eq(scopeBaselines.id, input.baselineId),
            eq(scopeBaselines.status, 'draft'),
            eq(scopeBaselines.version, input.expectedVersion),
          ),
        )
        .returning({ version: scopeBaselines.version });
      if (updated === undefined)
        return { ok: false, reason: 'version-conflict' };
      await addAudit(transaction, {
        ...input,
        action: 'scope.baseline.published',
        entityType: 'scope-baseline',
        entityId: input.baselineId,
        status: 'published',
        version: updated.version,
      });
      await addNotices(
        transaction,
        {
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          at: new Date(input.occurredAt),
        },
        { kind: 'signature-out-of-date', userIds: signedBefore },
      );
      return { ok: true };
    });
  }

  async openNextScope(
    input: Parameters<PrivateWorkflowsRepository['openNextScope']>[0],
  ): Promise<WorkflowMutationResult> {
    return this.database.transaction(async (transaction) => {
      if (
        !(await privateProjectExists(
          transaction,
          input.workspaceId,
          input.projectId,
        ))
      ) {
        return { ok: false, reason: 'forbidden' };
      }
      const [current] = await transaction
        .select()
        .from(scopeBaselines)
        .where(
          and(
            eq(scopeBaselines.workspaceId, input.workspaceId),
            eq(scopeBaselines.projectId, input.projectId),
            eq(scopeBaselines.id, input.currentBaselineId),
          ),
        )
        .for('update')
        .limit(1);
      const [latest] = await transaction
        .select({ id: scopeBaselines.id })
        .from(scopeBaselines)
        .where(
          and(
            eq(scopeBaselines.workspaceId, input.workspaceId),
            eq(scopeBaselines.projectId, input.projectId),
          ),
        )
        .orderBy(desc(scopeBaselines.versionNumber))
        .limit(1);
      if (
        current === undefined ||
        current.status !== 'published' ||
        current.versionNumber !== input.currentVersionNumber ||
        current.version !== input.expectedVersion ||
        latest?.id !== current.id
      ) {
        return { ok: false, reason: 'version-conflict' };
      }
      const at = new Date(input.occurredAt);
      await transaction.insert(scopeBaselines).values({
        id: input.nextBaselineId,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        versionNumber: current.versionNumber + 1,
        status: 'draft',
        previousBaselineId: current.id,
        createdAt: at,
        updatedAt: at,
      });
      const existingItems = await transaction
        .select()
        .from(scopeItems)
        .where(
          and(
            eq(scopeItems.workspaceId, input.workspaceId),
            eq(scopeItems.projectId, input.projectId),
            eq(scopeItems.baselineId, current.id),
          ),
        );
      if (existingItems.length > 0) {
        await transaction.insert(scopeItems).values(
          existingItems.map((item) => ({
            id: deterministicId(
              'scope-item',
              `${input.nextBaselineId}:${item.id}`,
            ),
            workspaceId: input.workspaceId,
            projectId: input.projectId,
            baselineId: input.nextBaselineId,
            key: item.key,
            type: item.type,
            statement: item.statement,
            ownerStakeholderId: item.ownerStakeholderId,
            ownerException: item.ownerException,
            createdAt: at,
            updatedAt: at,
          })),
        );
      }
      await addAudit(transaction, {
        ...input,
        action: 'scope.baseline.next-draft-opened',
        entityType: 'scope-baseline',
        entityId: input.nextBaselineId,
        status: 'draft',
        version: current.versionNumber + 1,
      });
      return { ok: true };
    });
  }
}
