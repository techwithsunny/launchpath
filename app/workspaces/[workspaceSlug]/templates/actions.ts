'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { PostgresProjectTemplateRepository } from '@/db/repositories/project-template-repository';
import { entityId, isoTimestamp } from '@/domain/contracts';
import { deterministicId } from '@/domain/determinism';
import { normalizeProjectTemplateContent } from '@/domain/project-template';
import { normalizeWorkspaceSlug } from '@/domain/workspace-permissions';

export type TemplateActionState = Readonly<{
  status: 'idle' | 'error';
  message?: string;
}>;

const baseSchema = z.object({
  workspaceSlug: z.string().min(1).max(80),
  name: z.string().trim().min(2).max(160),
  slug: z
    .string()
    .transform(normalizeWorkspaceSlug)
    .pipe(
      z
        .string()
        .min(2)
        .max(80)
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    ),
  description: z.string().trim().max(1000),
  workstreams: z.string().max(4000),
  discoveryQuestions: z.string().max(8000),
  inScope: z.string().max(8000),
  outOfScope: z.string().max(8000),
  assumptions: z.string().max(8000),
});

function lines(value: string): readonly string[] {
  return value.split(/\r?\n/);
}

function contentFrom(data: z.infer<typeof baseSchema>) {
  return normalizeProjectTemplateContent({
    workstreams: lines(data.workstreams),
    discoveryQuestions: lines(data.discoveryQuestions),
    initialScope: {
      inScope: lines(data.inScope),
      outOfScope: lines(data.outOfScope),
      assumptions: lines(data.assumptions),
    },
  });
}

function error(message: string): TemplateActionState {
  return { status: 'error', message };
}

export async function createTemplateAction(
  _previous: TemplateActionState,
  formData: FormData,
): Promise<TemplateActionState> {
  const parsed = baseSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return error('Check the template fields and try again.');

  const runtime = await openAuthorizedWorkspace(
    parsed.data.workspaceSlug,
    'template:create',
  );
  if (runtime.state === 'anonymous') {
    redirect(
      `/auth/sign-in?returnTo=/workspaces/${parsed.data.workspaceSlug}/templates`,
    );
  }
  if (runtime.state !== 'authenticated')
    return error('Template access is unavailable.');

  const naturalKey = `${runtime.workspace.id}:${parsed.data.slug}`;
  const occurredAt = isoTimestamp(new Date().toISOString());
  const repository = new PostgresProjectTemplateRepository(runtime.database);
  let result;
  try {
    result = await repository.createDraft({
      id: deterministicId('project-template', naturalKey),
      workspaceId: runtime.workspace.id,
      slug: parsed.data.slug,
      name: parsed.data.name,
      description: parsed.data.description,
      content: contentFrom(parsed.data),
      actorUserId: runtime.user.id,
      eventId: deterministicId(
        'workspace-access-event',
        `${naturalKey}:${occurredAt}`,
      ),
      occurredAt,
    });
  } finally {
    await runtime.close();
  }
  if (!result.ok) {
    return error(
      result.reason === 'slug-taken'
        ? 'That template URL key is already in use.'
        : 'The template could not be created.',
    );
  }
  redirect(
    `/workspaces/${parsed.data.workspaceSlug}/templates/${result.template.slug}`,
  );
}

const mutationSchema = baseSchema.extend({
  templateId: z.string().min(1),
  templateSlug: z.string().min(1).max(80),
  recordVersion: z.coerce.number().int().positive(),
  intent: z.enum(['save', 'publish', 'retire', 'clone']),
  latestPublishedVersion: z.coerce.number().int().positive().optional(),
  cloneSlug: z.string().optional(),
});

export async function mutateTemplateAction(
  _previous: TemplateActionState,
  formData: FormData,
): Promise<TemplateActionState> {
  const parsed = mutationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return error('Check the template fields and try again.');

  const permission =
    parsed.data.intent === 'publish' || parsed.data.intent === 'retire'
      ? 'template:publish'
      : parsed.data.intent === 'clone'
        ? 'template:create'
        : 'template:edit';
  const runtime = await openAuthorizedWorkspace(
    parsed.data.workspaceSlug,
    permission,
  );
  if (runtime.state !== 'authenticated')
    return error('Template access is unavailable.');

  const repository = new PostgresProjectTemplateRepository(runtime.database);
  const occurredAt = isoTimestamp(new Date().toISOString());
  const eventKey = `${runtime.workspace.id}:${parsed.data.templateId}:${parsed.data.intent}:${occurredAt}`;
  let result;
  try {
    if (parsed.data.intent === 'save') {
      result = await repository.updateDraft({
        workspaceId: runtime.workspace.id,
        templateId: entityId<'project-template'>(parsed.data.templateId),
        expectedVersion: parsed.data.recordVersion,
        name: parsed.data.name,
        description: parsed.data.description,
        content: contentFrom(parsed.data),
        actorUserId: runtime.user.id,
        eventId: deterministicId('workspace-access-event', eventKey),
        occurredAt,
      });
    } else if (parsed.data.intent === 'publish') {
      result = await repository.publish({
        workspaceId: runtime.workspace.id,
        templateId: entityId<'project-template'>(parsed.data.templateId),
        versionId: deterministicId(
          'project-template-version',
          `${parsed.data.templateId}:${(parsed.data.latestPublishedVersion ?? 0) + 1}`,
        ),
        expectedVersion: parsed.data.recordVersion,
        actorUserId: runtime.user.id,
        eventId: deterministicId('workspace-access-event', eventKey),
        occurredAt,
      });
    } else if (parsed.data.intent === 'retire') {
      result = await repository.retire({
        workspaceId: runtime.workspace.id,
        templateId: entityId<'project-template'>(parsed.data.templateId),
        expectedVersion: parsed.data.recordVersion,
        actorUserId: runtime.user.id,
        eventId: deterministicId('workspace-access-event', eventKey),
        occurredAt,
      });
    } else {
      if (
        parsed.data.latestPublishedVersion === undefined ||
        parsed.data.cloneSlug === undefined
      ) {
        return error('Publish this template before cloning a version.');
      }
      const cloneSlug = normalizeWorkspaceSlug(parsed.data.cloneSlug);
      if (cloneSlug.length < 2)
        return error('Add a URL key for the cloned draft.');
      const cloneKey = `${runtime.workspace.id}:${cloneSlug}`;
      result = await repository.cloneVersion({
        id: deterministicId('project-template', cloneKey),
        workspaceId: runtime.workspace.id,
        slug: cloneSlug,
        name: `${parsed.data.name} copy`,
        description: parsed.data.description,
        content: contentFrom(parsed.data),
        sourceTemplateId: entityId<'project-template'>(parsed.data.templateId),
        sourceVersionNumber: parsed.data.latestPublishedVersion,
        actorUserId: runtime.user.id,
        eventId: deterministicId('workspace-access-event', eventKey),
        occurredAt,
      });
    }
  } finally {
    await runtime.close();
  }

  if (!result.ok) {
    const messages = {
      'not-found': 'The template is no longer available.',
      'slug-taken': 'That cloned template URL key is already in use.',
      'version-conflict':
        'Someone changed this template. Refresh before trying again.',
      'retired-template': 'Retired templates cannot be changed or published.',
      'nothing-to-publish':
        'Add a workstream, discovery question, and in-scope item before publishing.',
    } as const;
    return error(messages[result.reason]);
  }

  const destination =
    parsed.data.intent === 'clone'
      ? result.template.slug
      : parsed.data.templateSlug;
  redirect(`/workspaces/${parsed.data.workspaceSlug}/templates/${destination}`);
}
