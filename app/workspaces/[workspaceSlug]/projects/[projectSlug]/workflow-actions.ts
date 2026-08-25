'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { PostgresPrivateWorkflowsRepository } from '@/db/repositories/private-workflows-repository';
import { correlationId, entityId, isoTimestamp } from '@/domain/contracts';
import { deterministicId } from '@/domain/determinism';

export type WorkflowActionState = Readonly<{
  status: 'idle' | 'error' | 'success';
  message?: string;
}>;

const contextSchema = z.object({
  workspaceSlug: z.string().min(1).max(80),
  projectSlug: z.string().min(1).max(80),
});

function messageFor(reason: string): string {
  const messages: Readonly<Record<string, string>> = {
    forbidden: 'This record is unavailable for editing.',
    'invalid-transition':
      'That state change is not allowed from the current state.',
    'missing-source':
      'Choose an accessible confirmed response and project owner.',
    'not-found': 'The record no longer exists. Refresh and try again.',
    'validation-error': 'Check the required evidence and try again.',
    'version-conflict':
      'Someone changed this record. Refresh before trying again.',
  };
  return messages[reason] ?? 'The change could not be saved.';
}

async function openProject(
  workspaceSlug: string,
  projectSlug: string,
  permission: 'discovery:edit' | 'scope:edit' | 'scope:publish',
) {
  const runtime = await openAuthorizedWorkspace(workspaceSlug, permission);
  if (runtime.state !== 'authenticated')
    return { runtime: null, project: null };
  const projects = new PostgresPrivateProjectRepository(runtime.database);
  const project = await projects.findBySlug(runtime.workspace.id, projectSlug);
  if (project === null) {
    await runtime.close();
    return { runtime: null, project: null };
  }
  return { runtime, project };
}

const responseSchema = contextSchema.extend({
  questionId: z.string().min(1),
  currentResponseId: z.string().optional(),
  expectedVersion: z.coerce.number().int().nonnegative(),
  answer: z.string().trim().min(1).max(8000),
  clarification: z.string().trim().max(1000).optional(),
  intent: z.enum(['save', 'submit', 'clarify', 'confirm']),
});

export async function saveResponseAction(
  _previous: WorkflowActionState,
  formData: FormData,
): Promise<WorkflowActionState> {
  const parsed = responseSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    return { status: 'error', message: 'Add an answer first.' };
  const { runtime, project } = await openProject(
    parsed.data.workspaceSlug,
    parsed.data.projectSlug,
    'discovery:edit',
  );
  if (runtime === null || project === null) {
    return { status: 'error', message: 'Discovery editing is unavailable.' };
  }

  const occurredAt = isoTimestamp(new Date().toISOString());
  const key = `${project.id}:${parsed.data.questionId}:${occurredAt}`;
  const repository = new PostgresPrivateWorkflowsRepository(runtime.database);
  let result;
  try {
    result = await repository.saveResponse({
      workspaceId: runtime.workspace.id,
      projectId: project.id,
      actorUserId: runtime.user.id,
      auditEventId: deterministicId('audit-event', `${key}:audit`),
      correlationId: correlationId(`response:${key}`),
      occurredAt,
      questionId: entityId<'questionnaire-question'>(parsed.data.questionId),
      currentResponseId: parsed.data.currentResponseId
        ? entityId<'questionnaire-response'>(parsed.data.currentResponseId)
        : null,
      nextResponseId: deterministicId('questionnaire-response', key),
      expectedVersion: parsed.data.expectedVersion,
      answer: parsed.data.answer,
      clarification: parsed.data.clarification || null,
      intent: parsed.data.intent,
    });
  } finally {
    await runtime.close();
  }
  if (!result.ok)
    return { status: 'error', message: messageFor(result.reason) };
  revalidatePath(
    `/workspaces/${parsed.data.workspaceSlug}/projects/${parsed.data.projectSlug}/discovery`,
  );
  return { status: 'success', message: 'Discovery evidence saved.' };
}

const requirementSchema = contextSchema.extend({
  requirementId: z.string().optional(),
  expectedVersion: z.coerce.number().int().nonnegative(),
  key: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9-]+$/),
  statement: z.string().trim().min(5).max(2000),
  rationale: z.string().trim().min(5).max(2000),
  acceptanceCriteria: z.string().trim().min(5).max(2000),
  priority: z.enum(['critical', 'high', 'medium', 'low']),
  ownerStakeholderId: z.string().min(1),
  sourceResponseId: z.string().min(1),
});

export async function saveRequirementAction(
  _previous: WorkflowActionState,
  formData: FormData,
): Promise<WorkflowActionState> {
  const parsed = requirementSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Complete the requirement and its evidence source.',
    };
  }
  const { runtime, project } = await openProject(
    parsed.data.workspaceSlug,
    parsed.data.projectSlug,
    'discovery:edit',
  );
  if (runtime === null || project === null) {
    return { status: 'error', message: 'Requirement editing is unavailable.' };
  }
  const occurredAt = isoTimestamp(new Date().toISOString());
  const requirementId = parsed.data.requirementId
    ? entityId<'requirement'>(parsed.data.requirementId)
    : deterministicId<'requirement'>(
        'requirement',
        `${project.id}:${parsed.data.key}:${occurredAt}`,
      );
  const key = `${project.id}:${requirementId}:${occurredAt}`;
  const repository = new PostgresPrivateWorkflowsRepository(runtime.database);
  let result;
  try {
    result = await repository.saveRequirement({
      workspaceId: runtime.workspace.id,
      projectId: project.id,
      actorUserId: runtime.user.id,
      auditEventId: deterministicId('audit-event', `${key}:audit`),
      correlationId: correlationId(`requirement:${key}`),
      occurredAt,
      requirementId,
      expectedVersion: parsed.data.expectedVersion,
      key: parsed.data.key.toUpperCase(),
      statement: parsed.data.statement,
      rationale: parsed.data.rationale,
      acceptanceCriteria: parsed.data.acceptanceCriteria,
      priority: parsed.data.priority,
      ownerStakeholderId: entityId<'stakeholder'>(
        parsed.data.ownerStakeholderId,
      ),
      sourceResponseId: entityId<'questionnaire-response'>(
        parsed.data.sourceResponseId,
      ),
    });
  } finally {
    await runtime.close();
  }
  if (!result.ok)
    return { status: 'error', message: messageFor(result.reason) };
  revalidatePath(
    `/workspaces/${parsed.data.workspaceSlug}/projects/${parsed.data.projectSlug}/discovery`,
  );
  return { status: 'success', message: 'Requirement and source saved.' };
}

const scopeItemSchema = contextSchema.extend({
  baselineId: z.string().min(1),
  scopeItemId: z.string().optional(),
  expectedVersion: z.coerce.number().int().nonnegative(),
  key: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9-]+$/),
  type: z.enum([
    'in-scope',
    'out-of-scope',
    'assumption',
    'dependency',
    'constraint',
  ]),
  statement: z.string().trim().min(3).max(2000),
  ownerStakeholderId: z.string().optional(),
  ownerException: z.string().trim().max(1000).optional(),
});

export async function saveScopeItemAction(
  _previous: WorkflowActionState,
  formData: FormData,
): Promise<WorkflowActionState> {
  const parsed = scopeItemSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    return { status: 'error', message: 'Check the scope item.' };
  const { runtime, project } = await openProject(
    parsed.data.workspaceSlug,
    parsed.data.projectSlug,
    'scope:edit',
  );
  if (runtime === null || project === null) {
    return { status: 'error', message: 'Scope editing is unavailable.' };
  }
  const occurredAt = isoTimestamp(new Date().toISOString());
  const scopeItemId = parsed.data.scopeItemId
    ? entityId<'scope-item'>(parsed.data.scopeItemId)
    : deterministicId<'scope-item'>(
        'scope-item',
        `${project.id}:${parsed.data.baselineId}:${parsed.data.key}:${occurredAt}`,
      );
  const key = `${project.id}:${scopeItemId}:${occurredAt}`;
  const repository = new PostgresPrivateWorkflowsRepository(runtime.database);
  let result;
  try {
    result = await repository.saveScopeItem({
      workspaceId: runtime.workspace.id,
      projectId: project.id,
      actorUserId: runtime.user.id,
      auditEventId: deterministicId('audit-event', `${key}:audit`),
      correlationId: correlationId(`scope-item:${key}`),
      occurredAt,
      baselineId: entityId<'scope-baseline'>(parsed.data.baselineId),
      scopeItemId,
      expectedVersion: parsed.data.expectedVersion,
      key: parsed.data.key.toUpperCase(),
      type: parsed.data.type,
      statement: parsed.data.statement,
      ownerStakeholderId: parsed.data.ownerStakeholderId
        ? entityId<'stakeholder'>(parsed.data.ownerStakeholderId)
        : null,
      ownerException: parsed.data.ownerException || null,
    });
  } finally {
    await runtime.close();
  }
  if (!result.ok)
    return { status: 'error', message: messageFor(result.reason) };
  revalidatePath(
    `/workspaces/${parsed.data.workspaceSlug}/projects/${parsed.data.projectSlug}/scope`,
  );
  return { status: 'success', message: 'Scope item saved.' };
}

const baselineSchema = contextSchema.extend({
  baselineId: z.string().min(1),
  baselineVersion: z.coerce.number().int().positive(),
  versionNumber: z.coerce.number().int().positive(),
});

export async function publishScopeAction(
  _previous: WorkflowActionState,
  formData: FormData,
): Promise<WorkflowActionState> {
  const parsed = baselineSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    return { status: 'error', message: 'Refresh the baseline.' };
  const { runtime, project } = await openProject(
    parsed.data.workspaceSlug,
    parsed.data.projectSlug,
    'scope:publish',
  );
  if (runtime === null || project === null) {
    return { status: 'error', message: 'Scope publication is unavailable.' };
  }
  const occurredAt = isoTimestamp(new Date().toISOString());
  const key = `${project.id}:${parsed.data.baselineId}:publish:${occurredAt}`;
  const repository = new PostgresPrivateWorkflowsRepository(runtime.database);
  let result;
  try {
    result = await repository.publishScope({
      workspaceId: runtime.workspace.id,
      projectId: project.id,
      actorUserId: runtime.user.id,
      auditEventId: deterministicId('audit-event', `${key}:audit`),
      correlationId: correlationId(`scope-publish:${key}`),
      occurredAt,
      baselineId: entityId<'scope-baseline'>(parsed.data.baselineId),
      expectedVersion: parsed.data.baselineVersion,
    });
  } finally {
    await runtime.close();
  }
  if (!result.ok)
    return { status: 'error', message: messageFor(result.reason) };
  revalidatePath(
    `/workspaces/${parsed.data.workspaceSlug}/projects/${parsed.data.projectSlug}/scope`,
  );
  return { status: 'success', message: 'Scope baseline published and locked.' };
}

export async function openNextScopeAction(
  _previous: WorkflowActionState,
  formData: FormData,
): Promise<WorkflowActionState> {
  const parsed = baselineSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success)
    return { status: 'error', message: 'Refresh the baseline.' };
  const { runtime, project } = await openProject(
    parsed.data.workspaceSlug,
    parsed.data.projectSlug,
    'scope:edit',
  );
  if (runtime === null || project === null) {
    return { status: 'error', message: 'Scope editing is unavailable.' };
  }
  const occurredAt = isoTimestamp(new Date().toISOString());
  const nextVersion = parsed.data.versionNumber + 1;
  const key = `${project.id}:scope:${nextVersion}`;
  const repository = new PostgresPrivateWorkflowsRepository(runtime.database);
  let result;
  try {
    result = await repository.openNextScope({
      workspaceId: runtime.workspace.id,
      projectId: project.id,
      actorUserId: runtime.user.id,
      auditEventId: deterministicId('audit-event', `${key}:audit`),
      correlationId: correlationId(`scope-next:${key}`),
      occurredAt,
      currentBaselineId: entityId<'scope-baseline'>(parsed.data.baselineId),
      currentVersionNumber: parsed.data.versionNumber,
      expectedVersion: parsed.data.baselineVersion,
      nextBaselineId: deterministicId('scope-baseline', key),
    });
  } finally {
    await runtime.close();
  }
  if (!result.ok)
    return { status: 'error', message: messageFor(result.reason) };
  revalidatePath(
    `/workspaces/${parsed.data.workspaceSlug}/projects/${parsed.data.projectSlug}/scope`,
  );
  return {
    status: 'success',
    message: `Draft baseline v${nextVersion} opened.`,
  };
}
