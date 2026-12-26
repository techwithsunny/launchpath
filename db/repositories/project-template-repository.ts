import { and, asc, desc, eq, ne, sql } from 'drizzle-orm';

import {
  entityId,
  isoTimestamp,
  type EntityId,
  type WorkspaceId,
} from '../../domain/contracts';
import {
  evaluateTemplatePublish,
  nextTemplateVersion,
} from '../../domain/project-template';
import type {
  ProjectTemplateRecord,
  ProjectTemplateRepository,
  ProjectTemplateVersionRecord,
  PublishTemplateResult,
  TemplateMutationResult,
} from '../../modules/templates/repository';
import type { LaunchPathDatabase } from '../client';
import {
  projectTemplates,
  projectTemplateVersions,
  workspaceAccessEvents,
} from '../schema';
import { confirmMember } from '../workspaces/active-member';

type TemplateRow = typeof projectTemplates.$inferSelect;
type TemplateVersionRow = typeof projectTemplateVersions.$inferSelect;

function toTemplate(row: TemplateRow): ProjectTemplateRecord {
  return {
    id: entityId<'project-template'>(row.id),
    workspaceId: entityId<'workspace'>(row.workspaceId),
    slug: row.slug,
    name: row.name,
    description: row.description,
    status: row.status,
    draftContent: row.draftContent,
    latestPublishedVersion: row.latestPublishedVersion,
    version: row.version,
  };
}

function toTemplateVersion(
  row: TemplateVersionRow,
): ProjectTemplateVersionRecord {
  return {
    id: entityId<'project-template-version'>(row.id),
    workspaceId: entityId<'workspace'>(row.workspaceId),
    templateId: entityId<'project-template'>(row.templateId),
    versionNumber: row.versionNumber,
    name: row.name,
    description: row.description,
    content: row.content,
    publishedAt: isoTimestamp(row.publishedAt.toISOString()),
  };
}

function isUniqueViolation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  if ('code' in error && error.code === '23505') return true;
  return 'cause' in error && isUniqueViolation(error.cause);
}

async function addEvent(
  transaction: Parameters<Parameters<LaunchPathDatabase['transaction']>[0]>[0],
  input: Readonly<{
    id: EntityId<'workspace-access-event'>;
    workspaceId: WorkspaceId;
    actorUserId: EntityId<'user'>;
    action: string;
    occurredAt: string;
    after: Readonly<Record<string, string | number | null>>;
  }>,
) {
  await confirmMember(
    transaction,
    input.workspaceId,
    input.actorUserId,
    input.action,
  );
  await transaction.insert(workspaceAccessEvents).values({
    id: input.id,
    workspaceId: input.workspaceId,
    actorUserId: input.actorUserId,
    action: input.action,
    occurredAt: new Date(input.occurredAt),
    afterSummary: input.after,
  });
}

export class PostgresProjectTemplateRepository implements ProjectTemplateRepository {
  constructor(private readonly database: LaunchPathDatabase) {}

  async list(workspaceId: WorkspaceId) {
    const rows = await this.database
      .select()
      .from(projectTemplates)
      .where(eq(projectTemplates.workspaceId, workspaceId))
      .orderBy(asc(projectTemplates.name), asc(projectTemplates.id));
    return rows.map(toTemplate);
  }

  async findBySlug(workspaceId: WorkspaceId, slug: string) {
    const [row] = await this.database
      .select()
      .from(projectTemplates)
      .where(
        and(
          eq(projectTemplates.workspaceId, workspaceId),
          eq(projectTemplates.slug, slug),
        ),
      )
      .limit(1);
    return row === undefined ? null : toTemplate(row);
  }

  async listVersions(
    workspaceId: WorkspaceId,
    templateId: EntityId<'project-template'>,
  ) {
    const rows = await this.database
      .select()
      .from(projectTemplateVersions)
      .where(
        and(
          eq(projectTemplateVersions.workspaceId, workspaceId),
          eq(projectTemplateVersions.templateId, templateId),
        ),
      )
      .orderBy(desc(projectTemplateVersions.versionNumber));
    return rows.map(toTemplateVersion);
  }

  async createDraft(
    input: Parameters<ProjectTemplateRepository['createDraft']>[0],
  ): Promise<TemplateMutationResult> {
    try {
      return await this.database.transaction(async (transaction) => {
        const [created] = await transaction
          .insert(projectTemplates)
          .values({
            id: input.id,
            workspaceId: input.workspaceId,
            slug: input.slug,
            name: input.name,
            description: input.description,
            status: 'draft',
            draftContent: input.content,
            createdByUserId: input.actorUserId,
            createdAt: new Date(input.occurredAt),
            updatedAt: new Date(input.occurredAt),
          })
          .returning();
        if (created === undefined) throw new Error('Template insert failed.');
        await addEvent(transaction, {
          id: input.eventId,
          workspaceId: input.workspaceId,
          actorUserId: input.actorUserId,
          action: 'template.created',
          occurredAt: input.occurredAt,
          after: { templateId: input.id, status: 'draft' },
        });
        return { ok: true, template: toTemplate(created) };
      });
    } catch (error) {
      if (isUniqueViolation(error)) return { ok: false, reason: 'slug-taken' };
      throw error;
    }
  }

  async updateDraft(
    input: Parameters<ProjectTemplateRepository['updateDraft']>[0],
  ): Promise<TemplateMutationResult> {
    return this.database.transaction(async (transaction) => {
      const [updated] = await transaction
        .update(projectTemplates)
        .set({
          name: input.name,
          description: input.description,
          draftContent: input.content,
          updatedAt: new Date(input.occurredAt),
          version: sql`${projectTemplates.version} + 1`,
        })
        .where(
          and(
            eq(projectTemplates.workspaceId, input.workspaceId),
            eq(projectTemplates.id, input.templateId),
            eq(projectTemplates.version, input.expectedVersion),
            ne(projectTemplates.status, 'retired'),
          ),
        )
        .returning();
      if (updated === undefined) {
        const [existing] = await transaction
          .select({
            version: projectTemplates.version,
            status: projectTemplates.status,
          })
          .from(projectTemplates)
          .where(
            and(
              eq(projectTemplates.workspaceId, input.workspaceId),
              eq(projectTemplates.id, input.templateId),
            ),
          )
          .limit(1);
        if (existing === undefined) return { ok: false, reason: 'not-found' };
        return {
          ok: false,
          reason:
            existing.status === 'retired'
              ? 'retired-template'
              : 'version-conflict',
        };
      }
      await addEvent(transaction, {
        id: input.eventId,
        workspaceId: input.workspaceId,
        actorUserId: input.actorUserId,
        action: 'template.draft.updated',
        occurredAt: input.occurredAt,
        after: { templateId: input.templateId, version: updated.version },
      });
      return { ok: true, template: toTemplate(updated) };
    });
  }

  async publish(
    input: Parameters<ProjectTemplateRepository['publish']>[0],
  ): Promise<PublishTemplateResult> {
    return this.database.transaction(async (transaction) => {
      const [current] = await transaction
        .select()
        .from(projectTemplates)
        .where(
          and(
            eq(projectTemplates.workspaceId, input.workspaceId),
            eq(projectTemplates.id, input.templateId),
          ),
        )
        .for('update')
        .limit(1);
      if (current === undefined) return { ok: false, reason: 'not-found' };

      const decision = evaluateTemplatePublish({
        status: current.status,
        content: current.draftContent,
        expectedRecordVersion: input.expectedVersion,
        actualRecordVersion: current.version,
      });
      if (!decision.allowed) return { ok: false, reason: decision.reason };

      const versionNumber = nextTemplateVersion(current.latestPublishedVersion);
      const [version] = await transaction
        .insert(projectTemplateVersions)
        .values({
          id: input.versionId,
          workspaceId: input.workspaceId,
          templateId: input.templateId,
          versionNumber,
          name: current.name,
          description: current.description,
          content: current.draftContent,
          publishedAt: new Date(input.occurredAt),
          publishedByUserId: input.actorUserId,
          createdAt: new Date(input.occurredAt),
        })
        .returning();
      const [updated] = await transaction
        .update(projectTemplates)
        .set({
          status: 'published',
          latestPublishedVersion: versionNumber,
          updatedAt: new Date(input.occurredAt),
          version: sql`${projectTemplates.version} + 1`,
        })
        .where(eq(projectTemplates.id, input.templateId))
        .returning();
      if (version === undefined || updated === undefined) {
        throw new Error('Template publication returned no record.');
      }
      await addEvent(transaction, {
        id: input.eventId,
        workspaceId: input.workspaceId,
        actorUserId: input.actorUserId,
        action: 'template.published',
        occurredAt: input.occurredAt,
        after: { templateId: input.templateId, version: versionNumber },
      });
      return {
        ok: true,
        template: toTemplate(updated),
        publishedVersion: toTemplateVersion(version),
      };
    });
  }

  async retire(
    input: Parameters<ProjectTemplateRepository['retire']>[0],
  ): Promise<TemplateMutationResult> {
    return this.database.transaction(async (transaction) => {
      const [updated] = await transaction
        .update(projectTemplates)
        .set({
          status: 'retired',
          updatedAt: new Date(input.occurredAt),
          version: sql`${projectTemplates.version} + 1`,
        })
        .where(
          and(
            eq(projectTemplates.workspaceId, input.workspaceId),
            eq(projectTemplates.id, input.templateId),
            eq(projectTemplates.version, input.expectedVersion),
            ne(projectTemplates.status, 'retired'),
          ),
        )
        .returning();
      if (updated === undefined)
        return { ok: false, reason: 'version-conflict' };
      await addEvent(transaction, {
        id: input.eventId,
        workspaceId: input.workspaceId,
        actorUserId: input.actorUserId,
        action: 'template.retired',
        occurredAt: input.occurredAt,
        after: { templateId: input.templateId, status: 'retired' },
      });
      return { ok: true, template: toTemplate(updated) };
    });
  }

  async cloneVersion(
    input: Parameters<ProjectTemplateRepository['cloneVersion']>[0],
  ): Promise<TemplateMutationResult> {
    try {
      return await this.database.transaction(async (transaction) => {
        const [source] = await transaction
          .select()
          .from(projectTemplateVersions)
          .where(
            and(
              eq(projectTemplateVersions.workspaceId, input.workspaceId),
              eq(projectTemplateVersions.templateId, input.sourceTemplateId),
              eq(
                projectTemplateVersions.versionNumber,
                input.sourceVersionNumber,
              ),
            ),
          )
          .limit(1);
        if (source === undefined) return { ok: false, reason: 'not-found' };
        const [created] = await transaction
          .insert(projectTemplates)
          .values({
            id: input.id,
            workspaceId: input.workspaceId,
            slug: input.slug,
            name: input.name,
            description: input.description,
            status: 'draft',
            draftContent: source.content,
            createdByUserId: input.actorUserId,
            createdAt: new Date(input.occurredAt),
            updatedAt: new Date(input.occurredAt),
          })
          .returning();
        if (created === undefined) throw new Error('Template clone failed.');
        await addEvent(transaction, {
          id: input.eventId,
          workspaceId: input.workspaceId,
          actorUserId: input.actorUserId,
          action: 'template.cloned',
          occurredAt: input.occurredAt,
          after: {
            sourceTemplateId: input.sourceTemplateId,
            sourceVersion: input.sourceVersionNumber,
            templateId: input.id,
          },
        });
        return { ok: true, template: toTemplate(created) };
      });
    } catch (error) {
      if (isUniqueViolation(error)) return { ok: false, reason: 'slug-taken' };
      throw error;
    }
  }
}
