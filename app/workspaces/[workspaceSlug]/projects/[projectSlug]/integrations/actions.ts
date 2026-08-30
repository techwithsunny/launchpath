'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { openAuthorizedWorkspace } from '@/adapters/workspaces/authorized-runtime';
import { PostgresPrivateIntegrationReadinessRepository } from '@/db/repositories/private-integration-readiness-repository';
import { PostgresPrivateProjectRepository } from '@/db/repositories/private-project-repository';
import { correlationId, entityId, isoTimestamp } from '@/domain/contracts';
import { deterministicId } from '@/domain/determinism';
import {
  PRIVATE_INTEGRATION_CHECK_POLICY_VERSION,
  PRIVATE_INTEGRATION_FIXTURE_VERSION,
  PRIVATE_INTEGRATION_RUNNER_VERSION,
  containsCredentialLikeValue,
  privateIntegrationEndpointPolicy,
  privateIntegrationAuthenticationMethods,
  privateIntegrationCheckTypes,
  privateIntegrationEnvironments,
  privateIntegrationIdempotencyModes,
  privateIntegrationSignatureContracts,
  privateIntegrationTypes,
  validatePrivateIntegrationPlan,
  type PrivateIntegrationPlanFields,
  type PrivateIntegrationPlanValidation,
  type PrivateIntegrationPayloadSchema,
} from '@/domain/integration-readiness';
import { PrivateIntegrationReadinessService } from '@/modules/integrations/private-readiness-service';

export type IntegrationActionState = Readonly<{
  status: 'idle' | 'error' | 'success';
  message?: string;
}>;

const context = z.object({
  workspaceSlug: z.string().min(1).max(80),
  projectSlug: z.string().min(1).max(80),
});

const planInput = context.extend({
  integrationId: z.string().trim().min(1).max(200).optional(),
  expectedProjectVersion: z.coerce.number().int().positive().optional(),
  expectedVersion: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(2).max(180),
  integrationType: z.enum(privateIntegrationTypes),
  critical: z.string().optional(),
  businessPurpose: z.string().trim().min(8).max(2_000),
  owner: z.string().trim().min(2).max(160),
  dependency: z.string().trim().min(2).max(1_000),
  environment: z.enum(privateIntegrationEnvironments),
  authenticationMethod: z.enum(privateIntegrationAuthenticationMethods),
  requiredScopes: z.string().trim().min(1).max(4_000),
  endpoint: z.string().trim().min(1).max(2_000),
  payloadSchema: z.string().trim().min(2).max(20_000),
  retryCount: z.coerce.number().int().min(0).max(10),
  timeoutMs: z.coerce.number().int().min(100).max(120_000),
  idempotencyMode: z.enum(privateIntegrationIdempotencyModes),
  rateLimitPerMinute: z.coerce.number().int().min(1).max(100_000),
  signatureContract: z.enum(privateIntegrationSignatureContracts),
  monitoringOwner: z.string().trim().min(2).max(160),
  rollbackPlan: z.string().trim().min(8).max(2_000),
  fixtureVersion: z.coerce.number().int().pipe(z.literal(1)),
});

function actionError(message: string): IntegrationActionState {
  return { status: 'error', message };
}

function messageFor(reason: string): string {
  const messages: Readonly<Record<string, string>> = {
    'canonical-project': 'Canonical public evidence is read-only.',
    'credential-like-value':
      'Credential-like values are never accepted. Enter method names and fictional metadata only.',
    'invalid-plan':
      'Complete every checklist field with synthetic, non-secret metadata.',
    'not-found': 'This integration is unavailable in the selected workspace.',
    'plan-limit': 'This project already has the maximum of 50 integrations.',
    'version-conflict':
      'This integration changed. Refresh before trying again.',
  };
  return messages[reason] ?? 'The integration change could not be saved.';
}

function integrationPath(workspaceSlug: string, projectSlug: string) {
  return `/workspaces/${workspaceSlug}/projects/${projectSlug}/integrations`;
}

async function openProject(
  workspaceSlug: string,
  projectSlug: string,
  permission: 'integration:edit' | 'integration:run',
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

function eventContext(
  workspaceId: string,
  projectId: string,
  actorUserId: string,
  operation: string,
) {
  const occurredAt = isoTimestamp(new Date().toISOString());
  const key = `${workspaceId}:${projectId}:${operation}:${occurredAt}`;
  return {
    workspaceId: entityId<'workspace'>(workspaceId),
    projectId: entityId<'implementation-project'>(projectId),
    actorUserId: entityId<'user'>(actorUserId),
    auditEventId: deterministicId<'audit-event'>('audit-event', `${key}:audit`),
    correlationId: correlationId(
      deterministicId<'integration-correlation'>(
        'integration-correlation',
        key,
      ),
    ),
    occurredAt,
  };
}

function planFromParsed(
  value: z.infer<typeof planInput>,
): PrivateIntegrationPlanValidation {
  let payloadSchema: PrivateIntegrationPayloadSchema;
  try {
    payloadSchema = JSON.parse(
      value.payloadSchema,
    ) as PrivateIntegrationPayloadSchema;
  } catch {
    return { ok: false, reason: 'invalid-plan' };
  }
  const candidate: PrivateIntegrationPlanFields = {
    name: value.name,
    integrationType: value.integrationType,
    critical: value.critical === 'on',
    businessPurpose: value.businessPurpose,
    owner: value.owner,
    dependency: value.dependency,
    environment: value.environment,
    authenticationMethod: value.authenticationMethod,
    requiredScopes: value.requiredScopes
      .split(/[\n,]/u)
      .map((scope) => scope.trim())
      .filter(Boolean),
    endpoint: value.endpoint,
    payloadSchema,
    retryCount: value.retryCount,
    timeoutMs: value.timeoutMs,
    idempotencyMode: value.idempotencyMode,
    rateLimitPerMinute: value.rateLimitPerMinute,
    signatureContract: value.signatureContract,
    monitoringOwner: value.monitoringOwner,
    rollbackPlan: value.rollbackPlan,
    fixtureVersion: PRIVATE_INTEGRATION_FIXTURE_VERSION,
    checkPolicyVersion: PRIVATE_INTEGRATION_CHECK_POLICY_VERSION,
    runnerVersion: PRIVATE_INTEGRATION_RUNNER_VERSION,
  };
  return validatePrivateIntegrationPlan(candidate);
}

export async function saveIntegrationPlanAction(
  _previous: IntegrationActionState,
  formData: FormData,
): Promise<IntegrationActionState> {
  const raw = Object.fromEntries(formData);
  if (
    typeof raw.endpoint === 'string' &&
    containsCredentialLikeValue(raw.endpoint)
  )
    return actionError(messageFor('credential-like-value'));
  if (
    typeof raw.endpoint !== 'string' ||
    !privateIntegrationEndpointPolicy(raw.endpoint).ok
  ) {
    return actionError(
      'Use a reserved synthetic HTTPS endpoint without credentials, encoding, query, fragment, or a non-standard port.',
    );
  }
  const parsed = planInput.safeParse(raw);
  if (!parsed.success) {
    return actionError('Complete every integration checklist field.');
  }
  const plan = planFromParsed(parsed.data);
  if (!plan.ok) return actionError(messageFor(plan.reason));
  const { runtime, project } = await openProject(
    parsed.data.workspaceSlug,
    parsed.data.projectSlug,
    'integration:edit',
  );
  if (runtime === null || project === null)
    return actionError('Integration authoring is unavailable.');
  const repository = new PostgresPrivateIntegrationReadinessRepository(
    runtime.database,
  );
  const event = eventContext(
    runtime.workspace.id,
    project.id,
    runtime.user.id,
    parsed.data.integrationId === undefined
      ? 'plan:create'
      : `plan:update:${parsed.data.integrationId}`,
  );
  let result;
  try {
    if (parsed.data.integrationId === undefined) {
      if (parsed.data.expectedProjectVersion === undefined)
        return actionError('Refresh the project before adding an integration.');
      result = await repository.createPlan({
        ...event,
        integrationId: deterministicId<'private-integration-plan'>(
          'private-integration-plan',
          `${project.id}:${plan.value.name}:${event.occurredAt}`,
        ),
        expectedProjectVersion: parsed.data.expectedProjectVersion,
        plan: plan.value,
      });
    } else {
      if (parsed.data.expectedVersion === undefined)
        return actionError('Refresh the integration before saving.');
      result = await repository.updatePlan({
        ...event,
        integrationId: entityId<'private-integration-plan'>(
          parsed.data.integrationId,
        ),
        expectedVersion: parsed.data.expectedVersion,
        plan: plan.value,
      });
    }
  } finally {
    await runtime.close();
  }
  if (!result.ok) return actionError(messageFor(result.reason));
  revalidatePath(
    integrationPath(parsed.data.workspaceSlug, parsed.data.projectSlug),
  );
  return {
    status: 'success',
    message:
      parsed.data.integrationId === undefined
        ? 'Integration plan created. Run the synthetic suite for evidence.'
        : 'Plan version saved. Earlier evidence is now historical.',
  };
}

const runInput = context.extend({
  integrationId: z.string().min(1).max(200),
  expectedVersion: z.coerce.number().int().positive(),
});

export async function runIntegrationChecksAction(
  _previous: IntegrationActionState,
  formData: FormData,
): Promise<IntegrationActionState> {
  const parsed = runInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return actionError('Refresh before running the suite.');
  const { runtime, project } = await openProject(
    parsed.data.workspaceSlug,
    parsed.data.projectSlug,
    'integration:run',
  );
  if (runtime === null || project === null)
    return actionError('Mock execution is unavailable.');
  const repository = new PostgresPrivateIntegrationReadinessRepository(
    runtime.database,
  );
  const service = new PrivateIntegrationReadinessService(repository);
  const event = eventContext(
    runtime.workspace.id,
    project.id,
    runtime.user.id,
    `mock-suite:${parsed.data.integrationId}`,
  );
  let result;
  try {
    result = await service.runAllChecks({
      ...event,
      integrationId: entityId<'private-integration-plan'>(
        parsed.data.integrationId,
      ),
      expectedVersion: parsed.data.expectedVersion,
      completedAt: event.occurredAt,
      runIdFor: (checkType) =>
        deterministicId<'private-integration-run'>(
          'private-integration-run',
          `${parsed.data.integrationId}:${checkType}:${event.occurredAt}`,
        ),
    });
  } finally {
    await runtime.close();
  }
  if (!result.ok) return actionError(messageFor(result.reason));
  revalidatePath(
    integrationPath(parsed.data.workspaceSlug, parsed.data.projectSlug),
  );
  return {
    status: 'success',
    message: `${privateIntegrationCheckTypes.length} deterministic mock checks recorded immutably.`,
  };
}
