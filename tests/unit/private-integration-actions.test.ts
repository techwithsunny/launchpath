import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  openWorkspace: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/adapters/workspaces/authorized-runtime', () => ({
  openAuthorizedWorkspace: mocks.openWorkspace,
}));

import { saveIntegrationPlanAction } from '../../app/workspaces/[workspaceSlug]/projects/[projectSlug]/integrations/actions';

function validForm(rollbackPlan: string): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    workspaceSlug: 'fictional-workspace',
    projectSlug: 'fictional-project',
    expectedProjectVersion: '1',
    name: 'Fictional outbound contract',
    integrationType: 'outbound-webhook',
    businessPurpose: 'Exercise deterministic fictional delivery evidence.',
    owner: 'Synthetic integration lead',
    dependency: 'Fictional event schema',
    environment: 'synthetic-staging',
    authenticationMethod: 'oauth-2-client-credentials',
    requiredScopes: 'events:write',
    endpoint: 'https://relaycrm.invalid/v1/events',
    payloadSchema: JSON.stringify({
      type: 'object',
      required: ['syntheticId'],
      properties: { syntheticId: { type: 'string' } },
    }),
    retryCount: '1',
    timeoutMs: '5000',
    idempotencyMode: 'event-identifier',
    rateLimitPerMinute: '60',
    signatureContract: 'hmac-sha256',
    monitoringOwner: 'Synthetic reliability lead',
    rollbackPlan,
    fixtureVersion: '1',
  }))
    form.set(key, value);
  return form;
}

describe('private integration action credential boundary', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([
    'signature = never-store',
    'SIG: never-store',
    'credential%2B%3Dnever-store',
    '%ZZsignature%253Dnever-store',
    'nested.auth[token_value]=never-store',
    'clientsecret=never-store',
    'clientSecretsValue=never-store',
    'access[token]: never-store',
    'accesstokens%253Dnever-store',
    'refresh-token-key=never-store',
    '%ZZrefreshtokenvalue%253Dnever-store',
    'headers.api%255Fkey%255Fvalue%253Dnever-store',
    '%ZZclient%252EprivateKeyValue%253Dnever-store',
    'https://relaycrm.invalid/hook?sig=never-store',
  ])('returns the typed redacted action failure for %s', async (value) => {
    await expect(
      saveIntegrationPlanAction(
        { status: 'idle' },
        validForm(`Rollback safely, then ${value}`),
      ),
    ).resolves.toEqual({
      status: 'error',
      message:
        'Credential-like values are never accepted. Enter method names and fictional metadata only.',
    });
    expect(mocks.openWorkspace).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('classifies a signature-bearing endpoint query as a credential failure', async () => {
    const form = validForm('Rollback the fictional event route safely.');
    form.set(
      'endpoint',
      'https://relaycrm.invalid/v1/events?signature=never-store',
    );
    await expect(
      saveIntegrationPlanAction({ status: 'idle' }, form),
    ).resolves.toEqual({
      status: 'error',
      message:
        'Credential-like values are never accepted. Enter method names and fictional metadata only.',
    });
    expect(mocks.openWorkspace).not.toHaveBeenCalled();
  });

  it('returns the typed redacted failure for semantics beyond the decode bound', async () => {
    let residualEncoding = 'status=synthetic';
    for (let round = 0; round < 5; round += 1)
      residualEncoding = encodeURIComponent(residualEncoding);
    await expect(
      saveIntegrationPlanAction(
        { status: 'idle' },
        validForm(`Rollback safely, then ${residualEncoding}`),
      ),
    ).resolves.toEqual({
      status: 'error',
      message:
        'Credential-like values are never accepted. Enter method names and fictional metadata only.',
    });
    expect(mocks.openWorkspace).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
