'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { correlationId, entityId, isoTimestamp } from '@/domain/contracts';
import { deterministicId } from '@/domain/determinism';
import { evaluatePrivateProjectCreation } from '@/domain/private-project';
import { normalizeWorkspaceSlug } from '@/domain/workspace-permissions';

export type CreateProjectState = Readonly<{
  status: 'idle' | 'error';
  message?: string;
}>;

const schema = z.object({
  workspaceSlug: z.string().min(1).max(80),
  templateVersionId: z.string().min(1),
  name: z.string().trim().min(2).max(200),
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
  objective: z.string().trim().min(10).max(2000),
  targetGoLiveDate: z
    .string()
    .regex(/^$|^\d{4}-\d{2}-\d{2}$/)
    .transform((value) => value || null),
  customerName: z.string().trim().min(2).max(200),
  implementationOwnerName: z.string().trim().min(2).max(160),
  customerOwnerName: z.string().trim().min(2).max(160),
  fictionalOnly: z.literal('on'),
});

export async function createPrivateProjectAction(
  _previous: CreateProjectState,
  formData: FormData,
): Promise<CreateProjectState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Complete the project brief and confirm fictional-data use.',
    };
  }

  const policy = evaluatePrivateProjectCreation({
    fictionalDeclaration: true,
    templateVersionPublished: true,
    targetGoLiveDate: parsed.data.targetGoLiveDate,
  });
  if (!policy.allowed) {
    return { status: 'error', message: 'The project brief is not valid.' };
  }

  const runtime = await openAuthorizedWorkspace(
    parsed.data.workspaceSlug,
    'project:create',
  );
  if (runtime.state === 'anonymous') {
    redirect(
      `/auth/sign-in?returnTo=/workspaces/${parsed.data.workspaceSlug}/projects`,
    );
  }
  if (runtime.state !== 'authenticated') {
    return { status: 'error', message: 'Project creation is unavailable.' };
  }

  const naturalKey = `${runtime.workspace.id}:${parsed.data.slug}`;
  const occurredAt = isoTimestamp(new Date().toISOString());
  const repository = new PostgresPrivateProjectRepository(runtime.database);
  let result;
  try {
    result = await repository.createFromTemplate({
      workspaceId: runtime.workspace.id,
      actorUserId: runtime.user.id,
      projectId: deterministicId('implementation-project', naturalKey),
      customerId: deterministicId('customer', naturalKey),
      implementationOwnerId: deterministicId(
        'stakeholder',
        `${naturalKey}:implementation`,
      ),
      customerOwnerId: deterministicId('stakeholder', `${naturalKey}:customer`),
      questionnaireTemplateId: deterministicId(
        'questionnaire-template',
        naturalKey,
      ),
      questionnaireRunId: deterministicId('questionnaire-run', naturalKey),
      baselineId: deterministicId('scope-baseline', naturalKey),
      auditEventId: deterministicId('audit-event', `${naturalKey}:created`),
      correlationId: correlationId(`project-create:${naturalKey}`),
      templateVersionId: entityId<'project-template-version'>(
        parsed.data.templateVersionId,
      ),
      slug: parsed.data.slug,
      name: parsed.data.name,
      objective: parsed.data.objective,
      customerName: parsed.data.customerName,
      implementationOwnerName: parsed.data.implementationOwnerName,
      customerOwnerName: parsed.data.customerOwnerName,
      targetGoLiveDate: parsed.data.targetGoLiveDate,
      occurredAt,
    });
  } finally {
    await runtime.close();
  }

  if (!result.ok) {
    return {
      status: 'error',
      message:
        result.reason === 'template-unavailable'
          ? 'That published template version is no longer available for new projects.'
          : 'That project URL key is already in use.',
    };
  }
  redirect(
    `/workspaces/${parsed.data.workspaceSlug}/projects/${result.project.slug}`,
  );
}
