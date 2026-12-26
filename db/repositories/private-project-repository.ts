import { and, asc, count, eq, ne } from 'drizzle-orm';

import { entityId, type WorkspaceId } from '../../domain/contracts';
import { deterministicId } from '../../domain/determinism';
import type {
  CreatePrivateProjectResult,
  PrivateProjectRepository,
  PrivateProjectSummary,
  PublishedTemplateChoice,
} from '../../modules/projects/private-project-repository';
import type { LaunchPathDatabase } from '../client';
import {
  auditEvents,
  customers,
  implementationProjects,
  projectTemplates,
  projectTemplateVersions,
  projectWorkstreams,
  questionnaireQuestions,
  questionnaireRuns,
  questionnaireTemplates,
  scopeBaselines,
  scopeItems,
  stakeholders,
} from '../schema';
import { confirmMember } from '../workspaces/active-member';

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  if ('code' in error && error.code === '23505') return true;
  return 'cause' in error && isUniqueViolation(error.cause);
}

type ProjectAggregate = Readonly<{
  id: string;
  workspaceId: string;
  slug: string | null;
  name: string;
  customerName: string;
  objective: string;
  phase: typeof implementationProjects.$inferSelect.phase;
  targetGoLiveDate: string | null;
  version: number;
  templateName: string;
  templateVersion: number;
}>;

async function countsFor(
  database: LaunchPathDatabase,
  workspaceId: WorkspaceId,
  projectId: string,
) {
  const [[workstreams], [questions], [scope]] = await Promise.all([
    database
      .select({ count: count() })
      .from(projectWorkstreams)
      .where(
        and(
          eq(projectWorkstreams.workspaceId, workspaceId),
          eq(projectWorkstreams.projectId, projectId),
        ),
      ),
    database
      .select({ count: count() })
      .from(questionnaireQuestions)
      .innerJoin(
        questionnaireRuns,
        and(
          eq(questionnaireRuns.workspaceId, questionnaireQuestions.workspaceId),
          eq(questionnaireRuns.templateId, questionnaireQuestions.templateId),
        ),
      )
      .where(
        and(
          eq(questionnaireRuns.workspaceId, workspaceId),
          eq(questionnaireRuns.projectId, projectId),
        ),
      ),
    database
      .select({ count: count() })
      .from(scopeItems)
      .where(
        and(
          eq(scopeItems.workspaceId, workspaceId),
          eq(scopeItems.projectId, projectId),
        ),
      ),
  ]);
  return {
    workstreamCount: Number(workstreams?.count ?? 0),
    questionCount: Number(questions?.count ?? 0),
    scopeItemCount: Number(scope?.count ?? 0),
  };
}

async function toSummary(
  database: LaunchPathDatabase,
  row: ProjectAggregate,
): Promise<PrivateProjectSummary> {
  if (row.slug === null) {
    throw new TypeError(
      'Private project summary requires a private project row.',
    );
  }
  return {
    id: entityId<'implementation-project'>(row.id),
    workspaceId: entityId<'workspace'>(row.workspaceId),
    slug: row.slug,
    name: row.name,
    customerName: row.customerName,
    objective: row.objective,
    phase: row.phase,
    targetGoLiveDate: row.targetGoLiveDate,
    version: row.version,
    templateName: row.templateName,
    templateVersion: row.templateVersion,
    ...(await countsFor(
      database,
      entityId<'workspace'>(row.workspaceId),
      row.id,
    )),
  };
}

export class PostgresPrivateProjectRepository implements PrivateProjectRepository {
  constructor(private readonly database: LaunchPathDatabase) {}

  async listPublishedTemplates(
    workspaceId: WorkspaceId,
  ): Promise<readonly PublishedTemplateChoice[]> {
    const rows = await this.database
      .select({
        id: projectTemplateVersions.id,
        templateName: projectTemplateVersions.name,
        versionNumber: projectTemplateVersions.versionNumber,
        content: projectTemplateVersions.content,
      })
      .from(projectTemplateVersions)
      .innerJoin(
        projectTemplates,
        and(
          eq(projectTemplates.workspaceId, projectTemplateVersions.workspaceId),
          eq(projectTemplates.id, projectTemplateVersions.templateId),
        ),
      )
      .where(
        and(
          eq(projectTemplateVersions.workspaceId, workspaceId),
          ne(projectTemplates.status, 'retired'),
        ),
      )
      .orderBy(
        asc(projectTemplateVersions.name),
        asc(projectTemplateVersions.versionNumber),
      );
    return rows.map((row) => ({
      id: entityId<'project-template-version'>(row.id),
      templateName: row.templateName,
      versionNumber: row.versionNumber,
      workstreamCount: row.content.workstreams.length,
      questionCount: row.content.discoveryQuestions.length,
      scopeItemCount:
        row.content.initialScope.inScope.length +
        row.content.initialScope.outOfScope.length +
        row.content.initialScope.assumptions.length,
    }));
  }

  private async baseRows(workspaceId: WorkspaceId, slug?: string) {
    return this.database
      .select({
        id: implementationProjects.id,
        workspaceId: implementationProjects.workspaceId,
        slug: implementationProjects.slug,
        name: implementationProjects.name,
        customerName: customers.name,
        objective: implementationProjects.objective,
        phase: implementationProjects.phase,
        targetGoLiveDate: implementationProjects.targetGoLiveDate,
        version: implementationProjects.version,
        templateName: projectTemplateVersions.name,
        templateVersion: projectTemplateVersions.versionNumber,
      })
      .from(implementationProjects)
      .innerJoin(
        customers,
        and(
          eq(customers.workspaceId, implementationProjects.workspaceId),
          eq(customers.id, implementationProjects.customerId),
        ),
      )
      .innerJoin(
        projectTemplateVersions,
        and(
          eq(
            projectTemplateVersions.workspaceId,
            implementationProjects.workspaceId,
          ),
          eq(
            projectTemplateVersions.id,
            implementationProjects.sourceTemplateVersionId,
          ),
        ),
      )
      .where(
        slug === undefined
          ? and(
              eq(implementationProjects.workspaceId, workspaceId),
              eq(implementationProjects.isCanonicalSeed, false),
            )
          : and(
              eq(implementationProjects.workspaceId, workspaceId),
              eq(implementationProjects.slug, slug),
              eq(implementationProjects.isCanonicalSeed, false),
            ),
      )
      .orderBy(
        asc(implementationProjects.name),
        asc(implementationProjects.id),
      );
  }

  async list(workspaceId: WorkspaceId) {
    const rows = await this.baseRows(workspaceId);
    return Promise.all(rows.map((row) => toSummary(this.database, row)));
  }

  async findBySlug(workspaceId: WorkspaceId, slug: string) {
    const [row] = await this.baseRows(workspaceId, slug);
    return row === undefined ? null : toSummary(this.database, row);
  }

  async createFromTemplate(
    input: Parameters<PrivateProjectRepository['createFromTemplate']>[0],
  ): Promise<CreatePrivateProjectResult> {
    try {
      return await this.database.transaction(async (transaction) => {
        const [source] = await transaction
          .select({
            version: projectTemplateVersions,
            templateStatus: projectTemplates.status,
          })
          .from(projectTemplateVersions)
          .innerJoin(
            projectTemplates,
            and(
              eq(
                projectTemplates.workspaceId,
                projectTemplateVersions.workspaceId,
              ),
              eq(projectTemplates.id, projectTemplateVersions.templateId),
            ),
          )
          .where(
            and(
              eq(projectTemplateVersions.workspaceId, input.workspaceId),
              eq(projectTemplateVersions.id, input.templateVersionId),
              ne(projectTemplates.status, 'retired'),
            ),
          )
          .limit(1);
        if (source === undefined)
          return { ok: false, reason: 'template-unavailable' };

        const at = new Date(input.occurredAt);
        await transaction.insert(customers).values({
          id: input.customerId,
          workspaceId: input.workspaceId,
          name: input.customerName,
          isFictional: true,
          createdAt: at,
          updatedAt: at,
        });
        await transaction.insert(implementationProjects).values({
          id: input.projectId,
          workspaceId: input.workspaceId,
          customerId: input.customerId,
          slug: input.slug,
          name: input.name,
          objective: input.objective,
          phase: 'discovery',
          targetGoLiveDate: input.targetGoLiveDate,
          sourceTemplateVersionId: input.templateVersionId,
          createdByUserId: input.actorUserId,
          isCanonicalSeed: false,
          createdAt: at,
          updatedAt: at,
        });

        await transaction.insert(stakeholders).values([
          {
            id: input.implementationOwnerId,
            workspaceId: input.workspaceId,
            projectId: input.projectId,
            name: input.implementationOwnerName,
            role: 'Implementation owner',
            organisation: 'LaunchPath practice team',
            createdAt: at,
            updatedAt: at,
          },
          {
            id: input.customerOwnerId,
            workspaceId: input.workspaceId,
            projectId: input.projectId,
            name: input.customerOwnerName,
            role: 'Fictional customer owner',
            organisation: input.customerName,
            createdAt: at,
            updatedAt: at,
          },
        ]);

        if (source.version.content.workstreams.length > 0) {
          await transaction.insert(projectWorkstreams).values(
            source.version.content.workstreams.map((name, index) => ({
              id: deterministicId(
                'project-workstream',
                `${input.projectId}:${index + 1}`,
              ),
              workspaceId: input.workspaceId,
              projectId: input.projectId,
              name,
              sortOrder: index + 1,
              createdAt: at,
              updatedAt: at,
            })),
          );
        }

        await transaction.insert(questionnaireTemplates).values({
          id: input.questionnaireTemplateId,
          workspaceId: input.workspaceId,
          name: `${input.name} discovery`,
          versionNumber: 1,
          status: 'published',
          publishedAt: at,
          createdAt: at,
          updatedAt: at,
        });
        if (source.version.content.discoveryQuestions.length > 0) {
          await transaction.insert(questionnaireQuestions).values(
            source.version.content.discoveryQuestions.map((prompt, index) => ({
              id: deterministicId(
                'questionnaire-question',
                `${input.projectId}:${index + 1}`,
              ),
              workspaceId: input.workspaceId,
              templateId: input.questionnaireTemplateId,
              section: 'Template discovery',
              prompt,
              responseType: 'text' as const,
              required: true,
              sortOrder: index + 1,
              createdAt: at,
              updatedAt: at,
            })),
          );
        }
        await transaction.insert(questionnaireRuns).values({
          id: input.questionnaireRunId,
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          templateId: input.questionnaireTemplateId,
          status: 'draft',
          startedAt: at,
          createdAt: at,
          updatedAt: at,
        });

        await transaction.insert(scopeBaselines).values({
          id: input.baselineId,
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          versionNumber: 1,
          status: 'draft',
          createdAt: at,
          updatedAt: at,
        });
        const scopeDrafts = [
          ...source.version.content.initialScope.inScope.map((statement) => ({
            type: 'in-scope' as const,
            statement,
            ownerStakeholderId: input.implementationOwnerId,
            ownerException: null,
          })),
          ...source.version.content.initialScope.outOfScope.map(
            (statement) => ({
              type: 'out-of-scope' as const,
              statement,
              ownerStakeholderId: null,
              ownerException: null,
            }),
          ),
          ...source.version.content.initialScope.assumptions.map(
            (statement) => ({
              type: 'assumption' as const,
              statement,
              ownerStakeholderId: null,
              ownerException: null,
            }),
          ),
        ];
        if (scopeDrafts.length > 0) {
          await transaction.insert(scopeItems).values(
            scopeDrafts.map((item, index) => ({
              id: deterministicId(
                'scope-item',
                `${input.projectId}:${index + 1}`,
              ),
              workspaceId: input.workspaceId,
              projectId: input.projectId,
              baselineId: input.baselineId,
              key: `SCOPE-${String(index + 1).padStart(3, '0')}`,
              ...item,
              createdAt: at,
              updatedAt: at,
            })),
          );
        }

        await confirmMember(
          transaction,
          input.workspaceId,
          input.actorUserId,
          'project.created',
        );
        await transaction.insert(auditEvents).values({
          id: input.auditEventId,
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          actorId: input.actorUserId,
          actorKind: 'authenticated-member',
          occurredAt: at,
          action: 'project.created.from-template',
          entityType: 'implementation-project',
          entityId: input.projectId,
          reason: 'Created from an immutable workspace template version.',
          correlationId: input.correlationId,
          source: 'application',
          afterSummary: {
            phase: 'discovery',
            version: source.version.versionNumber,
          },
        });

        return {
          ok: true,
          project: {
            id: input.projectId,
            workspaceId: input.workspaceId,
            slug: input.slug,
            name: input.name,
            customerName: input.customerName,
            objective: input.objective,
            phase: 'discovery',
            targetGoLiveDate: input.targetGoLiveDate,
            version: 1,
            templateName: source.version.name,
            templateVersion: source.version.versionNumber,
            workstreamCount: source.version.content.workstreams.length,
            questionCount: source.version.content.discoveryQuestions.length,
            scopeItemCount: scopeDrafts.length,
          },
        };
      });
    } catch (error) {
      if (isUniqueViolation(error)) return { ok: false, reason: 'slug-taken' };
      throw error;
    }
  }
}
