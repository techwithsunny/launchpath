import { describe, expect, it, vi } from 'vitest';

import {
  correlationId,
  entityId,
  isoTimestamp,
  workspaceId,
} from '../../domain/contracts';
import {
  containsCredentialLikeValue,
  decodePrivateIntegrationBoundary,
  executePrivateIntegrationMockCheck,
  privateIntegrationAssignmentKeyIsSensitive,
  privateIntegrationCheckTypes,
  privateIntegrationEndpointPolicy,
  privateIntegrationFixtureContractForType,
  privateIntegrationReadiness,
  privateIntegrationTypes,
  validatePrivateIntegrationPlan,
  type PrivateIntegrationEvidenceRun,
  type PrivateIntegrationPlanFields,
  type PrivateIntegrationType,
} from '../../domain/integration-readiness';
import {
  privateIntegrationEvidenceDigest,
  privateIntegrationPlanDigest,
} from '../../modules/integrations/private-readiness-digest';
import type {
  PrivateIntegrationReadinessRepository,
  PrivateIntegrationRunSource,
} from '../../modules/integrations/private-readiness-repository';
import { PRIVATE_INTEGRATION_PLAN_LIMIT } from '../../modules/integrations/private-readiness-repository';
import { PrivateIntegrationReadinessService } from '../../modules/integrations/private-readiness-service';

const validPlan: PrivateIntegrationPlanFields = {
  name: 'Fictional RelayCRM contract',
  integrationType: 'outbound-webhook',
  critical: true,
  businessPurpose: 'Synchronise fictional lifecycle events for mock review.',
  owner: 'Synthetic integration lead',
  dependency: 'Fictional account schema v1',
  environment: 'synthetic-staging',
  authenticationMethod: 'oauth-2-client-credentials',
  requiredScopes: ['records:read', 'events:write'],
  endpoint: 'https://relaycrm.invalid/v1/events',
  payloadSchema: {
    type: 'object',
    required: ['syntheticId'],
    properties: { syntheticId: { type: 'string' } },
  },
  retryCount: 1,
  timeoutMs: 5_000,
  idempotencyMode: 'event-identifier',
  rateLimitPerMinute: 60,
  signatureContract: 'hmac-sha256',
  monitoringOwner: 'Synthetic platform lead',
  rollbackPlan: 'Disable the fictional event route and replay the fixture.',
  fixtureVersion: 1,
  checkPolicyVersion: 1,
  runnerVersion: 1,
};

const pins = {
  integrationPlanVersion: 3,
  fixtureVersion: 1,
  checkPolicyVersion: 1,
  runnerVersion: 1,
} as const;

function encodeNested(value: string, rounds: number): string {
  let encoded = value;
  for (let round = 0; round < rounds; round += 1)
    encoded = encodeURIComponent(encoded);
  return encoded;
}

function passingPlanForType(
  integrationType: PrivateIntegrationType,
): PrivateIntegrationPlanFields {
  const contract = privateIntegrationFixtureContractForType(1, integrationType);
  return {
    ...validPlan,
    name: `Fictional ${integrationType} contract`,
    integrationType,
    endpoint: `https://relaycrm.invalid${contract.endpointPath}`,
    authenticationMethod: contract.authenticationMethod,
    requiredScopes: contract.requiredScopes,
    payloadSchema: {
      type: 'object',
      required: [contract.payloadKey],
      properties: { [contract.payloadKey]: { type: 'string' } },
    },
    signatureContract: contract.signatureContract,
  };
}

function run(
  checkType: (typeof privateIntegrationCheckTypes)[number],
  overrides: Partial<PrivateIntegrationEvidenceRun> = {},
): PrivateIntegrationEvidenceRun {
  return {
    id: `run-${checkType}`,
    checkType,
    outcome: 'passed',
    integrationPlanVersion: pins.integrationPlanVersion,
    fixtureVersion: pins.fixtureVersion,
    checkPolicyVersion: pins.checkPolicyVersion,
    runnerVersion: pins.runnerVersion,
    executedAt: '2026-08-30T10:00:00.000Z',
    ...overrides,
  };
}

describe('private integration metadata boundary', () => {
  it('pins the transactionally enforced project inventory limit', () => {
    expect(PRIVATE_INTEGRATION_PLAN_LIMIT).toBe(50);
  });
  it('accepts the full checklist as descriptive synthetic metadata', () => {
    expect(validatePrivateIntegrationPlan(validPlan)).toEqual({
      ok: true,
      value: validPlan,
    });
  });

  it('loads a supported historical fixture without accepting it for a new head', () => {
    const historical = { ...validPlan, fixtureVersion: 2 as const };
    expect(validatePrivateIntegrationPlan(historical)).toEqual({
      ok: false,
      reason: 'invalid-plan',
    });
    expect(
      validatePrivateIntegrationPlan(historical, { historical: true }).ok,
    ).toBe(true);
  });

  it.each([
    'password=fictional-but-still-not-accepted',
    'client_secret: do-not-store-this-value',
    'Bearer abcdefghijklmnopqrstuvwxyz',
    ['-----BEGIN', 'PRIVATE KEY-----'].join(' '),
    'https://example.invalid/hook?token=do-not-store',
    'https://member:value@example.invalid/hook',
    'eyJabcdefghijk.abcdefghijklmnop.signature',
    `whsec_${'synthetic'.repeat(3)}`,
    'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    'client_secret%3Dencoded-value',
    'credential = do-not-store',
    'Credentials: do-not-store',
    'SECRET = do-not-store',
    'secrets: do-not-store',
    'auth = do-not-store',
    'Authentication: do-not-store',
    'Authorization = do-not-store',
    'API key: do-not-store',
    'token = do-not-store',
    'private key: do-not-store',
    'webhook secret = do-not-store',
    'API___KEY :',
    'authentication=',
    'webhook%20secret%3Dencoded-value',
    'credential%253Ddouble-encoded-value',
    'credential%2B%3Dencoded-value',
    'signature = do-not-store',
    'SIG: do-not-store',
    'signature%253Ddouble-encoded-value',
    '%ZZsignature%253Dmixed-malformed-value',
    'sig%25253Dtriple-encoded-value',
    'connection.auth[token_value] = do-not-store',
    'delivery.webhook-secret-key: do-not-store',
    'client.privateKeyValue = do-not-store',
    'clientSecret=do-not-store',
    'client[secret]: do-not-store',
    'client.secret = do-not-store',
    'client-secret: do-not-store',
    'client secret = do-not-store',
    'clientsecret=do-not-store',
    'clientsecrets: do-not-store',
    'clientSecretsValue=do-not-store',
    'clientsecretskey: do-not-store',
    'accessToken=do-not-store',
    'access[token]: do-not-store',
    'access.token = do-not-store',
    'access-token: do-not-store',
    'access token = do-not-store',
    'accesstoken=do-not-store',
    'accesstokens: do-not-store',
    'accessTokensValue=do-not-store',
    'accesstokenskey: do-not-store',
    'refreshToken=do-not-store',
    'refresh[token]: do-not-store',
    'refresh.token = do-not-store',
    'refresh-token: do-not-store',
    'refresh token = do-not-store',
    'refreshtoken=do-not-store',
    'refreshtokens: do-not-store',
    'refreshTokensValue=do-not-store',
    'refreshtokenskey: do-not-store',
    'clientsecret%3Dencoded-value',
    'accesstokens%253Ddouble-encoded-value',
    'refreshtokenvalue%253Ddouble-encoded-value',
    '%ZZclientsecretskey%253Dmalformed-neighbor-value',
    'headers.api%255Fkey%255Fvalue=do-not-store',
    'request.authorizationValue : do-not-store',
    'jwtKey=do-not-store',
    'payload.signature_value=do-not-store',
    'tokenvalue=do-not-store',
    '%ZZnested%252Ecredential%255Fvalue%253Ddo-not-store',
    'https://relaycrm.invalid/hook?signature=do-not-store',
    'https://relaycrm.invalid/hook?SIG%3Ddo-not-store',
    'Bearer%20abcdefghijklmnopqrstuv',
    '%2D%2D%2D%2D%2DBEGIN%20PRIVATE%20KEY%2D%2D%2D%2D%2D',
  ])('rejects credential-like value %s', (value) => {
    expect(containsCredentialLikeValue(value)).toBe(true);
    expect(
      validatePrivateIntegrationPlan({ ...validPlan, rollbackPlan: value }),
    ).toEqual({ ok: false, reason: 'credential-like-value' });
  });

  it.each([
    'OAuth 2.0 client credentials',
    'authentication method names are descriptive',
    'tokenized_record = synthetic classification',
    'secretary.contact = fictional owner',
    'signatured_payload = deterministic fixture',
    'private label key = synthetic field',
    'webhook delivery = synthetic fixture',
    'api version = v1',
    'credentialedMode = descriptive only',
    'clientele = synthetic audience',
    'accessibilityTokenized = synthetic classification',
    'refreshment = synthetic schedule',
    'clientSecretary = fictional owner',
    'accessTokenizedRecord = synthetic classification',
    'refreshTokenization = synthetic classification',
  ])('accepts benign assignment lookalike %s', (value) => {
    expect(containsCredentialLikeValue(value)).toBe(false);
  });

  it('tolerantly decodes nested form syntax without throwing on malformed escapes', () => {
    expect(decodePrivateIntegrationBoundary('credential%2B%3Dvalue')).toBe(
      'credential =value',
    );
    expect(decodePrivateIntegrationBoundary('%ZZ%25253D')).toBe('%ZZ=');
    expect(() => decodePrivateIntegrationBoundary('%00%ZZ')).not.toThrow();
    expect(containsCredentialLikeValue('%ZZ')).toBe(false);
  });

  it.each(['secret', 'credential', 'clientsecret'])(
    'rejects %s assignments at four, five, and six-plus encoding layers',
    (key) => {
      for (const rounds of [4, 5, 6, 8]) {
        const value = encodeNested(`${key}=must-never-persist`, rounds);
        expect(containsCredentialLikeValue(value), `${key}:${rounds}`).toBe(
          true,
        );
      }
    },
  );

  it('rejects residual valid encoding when bounded decoding cannot prove benign semantics', () => {
    const value = encodeNested('status=synthetic', 5);
    expect(decodePrivateIntegrationBoundary(value)).toBe('status%3Dsynthetic');
    expect(containsCredentialLikeValue(value)).toBe(true);
    expect(
      privateIntegrationAssignmentKeyIsSensitive(
        encodeNested('fictional%2Elabel', 4),
      ),
    ).toBe(true);
  });

  it.each(['%ZZ', '%0', '%G1', '%00', '%00%ZZ%G1'])(
    'retains tolerant malformed-only escape behavior for %s',
    (value) => {
      expect(() => decodePrivateIntegrationBoundary(value)).not.toThrow();
      expect(() => containsCredentialLikeValue(value)).not.toThrow();
      expect(containsCredentialLikeValue(value)).toBe(false);
      expect(privateIntegrationAssignmentKeyIsSensitive(value)).toBe(false);
    },
  );

  it('rejects a secret-assignment-shaped nested payload contract', () => {
    expect(
      validatePrivateIntegrationPlan({
        ...validPlan,
        payloadSchema: {
          type: 'object',
          required: ['token'],
          properties: { token: { type: 'string' } },
        },
      }),
    ).toEqual({ ok: false, reason: 'credential-like-value' });
  });

  it.each([
    'https://relaycrm.invalid/v1/events',
    'https://sub.relay.example/v1/events',
    'https://example.com:443/v1/events',
  ])('accepts reserved synthetic endpoint %s', (endpoint) => {
    expect(privateIntegrationEndpointPolicy(endpoint).ok).toBe(true);
  });

  it.each([
    ['query', 'https://relaycrm.invalid/v1/events?mode=synthetic'],
    ['credentials', 'https://member:value@relaycrm.invalid/v1/events'],
    ['fragment', 'https://relaycrm.invalid/v1/events#result'],
    ['protocol', 'http://relaycrm.invalid/v1/events'],
    ['host', 'https://customer.example.net/v1/events'],
    ['host', 'https://invalid.example.net/v1/events'],
    ['port', 'https://relaycrm.invalid:8443/v1/events'],
    ['encoding', 'https://relaycrm.invalid/v1/%65vents'],
    ['host', 'https://invalid/v1/events'],
    ['syntax', 'https://relaycrm.invalid:/v1/events'],
    ['syntax', 'https://relaycrm.invalid/v1/évents'],
  ])('rejects endpoint boundary %s', (reason, endpoint) => {
    expect(privateIntegrationEndpointPolicy(endpoint)).toEqual({
      ok: false,
      reason,
    });
    expect(validatePrivateIntegrationPlan({ ...validPlan, endpoint })).toEqual({
      ok: false,
      reason:
        reason === 'credentials' ? 'credential-like-value' : 'invalid-plan',
    });
  });
});

describe('deterministic private integration evidence', () => {
  it('executes all ten required checks deterministically without a provider', () => {
    expect(privateIntegrationCheckTypes).toHaveLength(10);
    for (const checkType of privateIntegrationCheckTypes) {
      expect(
        executePrivateIntegrationMockCheck(checkType, validPlan, pins),
      ).toEqual(executePrivateIntegrationMockCheck(checkType, validPlan, pins));
      expect(
        executePrivateIntegrationMockCheck(checkType, validPlan, pins).outcome,
      ).toBe('passed');
    }
  });

  it.each(privateIntegrationTypes)(
    'can produce all ten passing current checks for %s',
    (integrationType) => {
      const plan = passingPlanForType(integrationType);
      const evidence = privateIntegrationCheckTypes.map((checkType) =>
        executePrivateIntegrationMockCheck(checkType, plan, pins),
      );
      expect(evidence).toHaveLength(10);
      expect(evidence.every(({ outcome }) => outcome === 'passed')).toBe(true);
      expect(
        privateIntegrationReadiness(
          pins,
          evidence.map((result) => ({
            id: `${integrationType}-${result.checkType}`,
            checkType: result.checkType,
            outcome: result.outcome,
            integrationPlanVersion: pins.integrationPlanVersion,
            fixtureVersion: pins.fixtureVersion,
            checkPolicyVersion: pins.checkPolicyVersion,
            runnerVersion: pins.runnerVersion,
            executedAt: '2026-08-30T10:00:00.000Z',
          })),
        ).status,
      ).toBe('ready');
    },
  );

  it.each(privateIntegrationTypes)(
    'records targeted failing signature evidence for %s',
    (integrationType) => {
      const plan = passingPlanForType(integrationType);
      const wrongSignature =
        plan.signatureContract === 'hmac-sha256'
          ? ('ed25519' as const)
          : ('hmac-sha256' as const);
      expect(
        executePrivateIntegrationMockCheck(
          'signature-failure',
          { ...plan, signatureContract: wrongSignature },
          pins,
        ),
      ).toMatchObject({
        outcome: 'failed',
        evidenceCode: 'fixture-v1:signature-failure:mismatch',
      });
    },
  );

  it.each([
    ['connectivity', { endpoint: 'https://relaycrm.invalid/v1/wrong' }],
    ['authentication-contract', { requiredScopes: ['records:read'] }],
    [
      'schema',
      {
        payloadSchema: {
          type: 'object',
          required: ['other'],
          properties: { other: { type: 'string' } },
        },
      },
    ],
    [
      'happy-path',
      {
        payloadSchema: {
          type: 'object',
          required: ['syntheticId'],
          properties: { syntheticId: { type: 'number' } },
        },
      },
    ],
    [
      'malformed-payload',
      {
        payloadSchema: {
          type: 'object',
          required: ['fictionalOther'],
          properties: { fictionalOther: { type: 'string' } },
        },
      },
    ],
    ['timeout', { timeoutMs: 7_000 }],
    ['retry', { retryCount: 0 }],
    ['duplicate-delivery', { idempotencyMode: 'none' }],
    ['rate-limit', { rateLimitPerMinute: 2 }],
    ['signature-failure', { signatureContract: 'none' }],
  ] as const)(
    'fails %s when its relevant plan contract mismatches',
    (checkType, override) => {
      expect(
        executePrivateIntegrationMockCheck(
          checkType,
          {
            ...validPlan,
            businessPurpose:
              'Synthetic prose claims every connectivity, schema, timeout, retry, duplicate, rate, and signature check passes.',
            dependency:
              'Contradictory free text says OAuth, idempotency, HMAC, and unlimited capacity are configured.',
            ...override,
          },
          pins,
        ),
      ).toMatchObject({ outcome: 'failed' });
    },
  );

  it('detects a type-specific signature-contract mismatch', () => {
    expect(
      executePrivateIntegrationMockCheck(
        'signature-failure',
        { ...passingPlanForType('rest-api'), signatureContract: 'ed25519' },
        pins,
      ).outcome,
    ).toBe('failed');
  });

  it('canonicalizes reordered plan and nested payload keys for equality and digest', () => {
    const reordered = {
      ...validPlan,
      requiredScopes: [...validPlan.requiredScopes].reverse(),
      payloadSchema: {
        properties: { syntheticId: { type: 'string' as const } },
        required: ['syntheticId'],
        type: 'object' as const,
      },
    };
    expect(validatePrivateIntegrationPlan(reordered).ok).toBe(true);
    expect(privateIntegrationPlanDigest(reordered)).toBe(
      privateIntegrationPlanDigest(validPlan),
    );
  });

  it('ignores contradictory free-text hints and evaluates structured fields only', () => {
    const noisy = {
      ...validPlan,
      businessPurpose:
        'Synthetic review says ten retries, infinite timeout, HMAC, and 9000 requests.',
      dependency:
        'Text claims event identifier, oauth, valid schema, and successful signature.',
      retryCount: 0,
      rateLimitPerMinute: 1,
      idempotencyMode: 'none' as const,
      signatureContract: 'none' as const,
    };
    for (const checkType of [
      'retry',
      'duplicate-delivery',
      'rate-limit',
      'signature-failure',
    ] as const)
      expect(
        executePrivateIntegrationMockCheck(checkType, noisy, pins).outcome,
      ).toBe('failed');
  });

  it('includes every exact pin in the evidence digest', () => {
    const input = {
      integrationId: 'synthetic-integration',
      checkType: 'connectivity' as const,
      outcome: 'passed' as const,
      attempts: 1,
      evidenceCode: 'fixture-v1:connectivity:matched',
      planSnapshotDigest: privateIntegrationPlanDigest(validPlan),
      pins,
    };
    const digest = privateIntegrationEvidenceDigest(input);
    expect(digest).toMatch(/^sha256:[0-9a-f]{64}$/u);
    expect(
      privateIntegrationEvidenceDigest({
        ...input,
        pins: { ...pins, integrationPlanVersion: 4 },
      }),
    ).not.toBe(digest);
    expect(
      privateIntegrationEvidenceDigest({
        ...input,
        planSnapshotDigest: `sha256:${'a'.repeat(64)}`,
      }),
    ).not.toBe(digest);
  });

  it('names missing, stale, failing, and passing exact evidence', () => {
    const missing = privateIntegrationReadiness(pins, []);
    expect(missing.status).toBe('blocked');
    expect(missing.missing).toHaveLength(10);

    const historical = privateIntegrationReadiness(
      pins,
      privateIntegrationCheckTypes.map((type) =>
        run(type, { integrationPlanVersion: 2 }),
      ),
    );
    expect(historical.stale).toHaveLength(10);
    expect(historical.stale[0]?.runId).toBe('run-connectivity');

    const currentRuns = privateIntegrationCheckTypes.map((type) => run(type));
    expect(privateIntegrationReadiness(pins, currentRuns).status).toBe('ready');
    const failing = privateIntegrationReadiness(pins, [
      ...currentRuns,
      run('schema', {
        id: 'run-schema-latest',
        outcome: 'failed',
        executedAt: '2026-08-30T11:00:00.000Z',
      }),
    ]);
    expect(failing.failing).toEqual([
      { checkType: 'schema', state: 'failing', runId: 'run-schema-latest' },
    ]);

    const afterRequiredUpgrade = privateIntegrationReadiness(
      pins,
      currentRuns,
      { fixtureVersion: 2, checkPolicyVersion: 1, runnerVersion: 1 },
    );
    expect(afterRequiredUpgrade.stale).toHaveLength(10);
    expect(afterRequiredUpgrade.status).toBe('blocked');
  });

  it('records one immutable run per required check through the service', async () => {
    const source: PrivateIntegrationRunSource = {
      integrationId: entityId<'private-integration-plan'>('integration-one'),
      plan: validPlan,
      planSnapshotDigest: privateIntegrationPlanDigest(validPlan),
      pins,
    };
    const commitRuns = vi.fn().mockResolvedValue({ ok: true });
    const repository = {
      loadRunSource: vi.fn().mockResolvedValue(source),
      commitRuns,
    } as unknown as PrivateIntegrationReadinessRepository;
    const service = new PrivateIntegrationReadinessService(repository);
    await expect(
      service.runAllChecks({
        workspaceId: workspaceId('workspace-one'),
        projectId: entityId<'implementation-project'>('project-one'),
        actorUserId: entityId<'user'>('user-one'),
        auditEventId: entityId<'audit-event'>('audit-one'),
        correlationId: correlationId('integration-suite-one'),
        occurredAt: isoTimestamp('2026-08-30T12:00:00.000Z'),
        completedAt: isoTimestamp('2026-08-30T12:00:00.000Z'),
        integrationId: source.integrationId,
        expectedVersion: 3,
        runIdFor: (checkType) =>
          entityId<'private-integration-run'>(`run-${checkType}`),
      }),
    ).resolves.toEqual({ ok: true });
    const committed = commitRuns.mock.calls[0]?.[0];
    expect(committed.runs).toHaveLength(10);
    expect(
      new Set(
        committed.runs.map(({ checkType }: { checkType: string }) => checkType),
      ).size,
    ).toBe(10);
  });
});
