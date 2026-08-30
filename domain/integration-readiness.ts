export type IntegrationCheck = Readonly<{
  id: string;
  label: string;
  required: boolean;
  passed: boolean;
  evidence: string;
}>;

export const privateIntegrationTypes = [
  'rest-api',
  'outbound-webhook',
  'inbound-webhook',
  'sso',
  'scheduled-file-exchange',
  'analytics-export',
] as const;

export type PrivateIntegrationType = (typeof privateIntegrationTypes)[number];

export const privateIntegrationCheckTypes = [
  'connectivity',
  'authentication-contract',
  'schema',
  'happy-path',
  'malformed-payload',
  'timeout',
  'retry',
  'duplicate-delivery',
  'rate-limit',
  'signature-failure',
] as const;

export type PrivateIntegrationCheckType =
  (typeof privateIntegrationCheckTypes)[number];

export const PRIVATE_INTEGRATION_CHECK_POLICY_VERSION = 1;
export const PRIVATE_INTEGRATION_RUNNER_VERSION = 1;
export const PRIVATE_INTEGRATION_FIXTURE_VERSION = 1;
export const privateIntegrationSupportedFixtureVersions = [1, 2] as const;
export const privateIntegrationSupportedCheckPolicyVersions = [1] as const;
export const privateIntegrationSupportedRunnerVersions = [1] as const;
export type PrivateIntegrationFixtureVersion =
  (typeof privateIntegrationSupportedFixtureVersions)[number];

export type PrivateIntegrationRequiredVersions = Readonly<{
  fixtureVersion: PrivateIntegrationFixtureVersion;
  checkPolicyVersion: number;
  runnerVersion: number;
}>;

export const PRIVATE_INTEGRATION_REQUIRED_VERSIONS = {
  fixtureVersion: PRIVATE_INTEGRATION_FIXTURE_VERSION,
  checkPolicyVersion: PRIVATE_INTEGRATION_CHECK_POLICY_VERSION,
  runnerVersion: PRIVATE_INTEGRATION_RUNNER_VERSION,
} as const satisfies PrivateIntegrationRequiredVersions;

export const privateIntegrationEnvironments = [
  'synthetic-test',
  'synthetic-staging',
] as const;
export type PrivateIntegrationEnvironment =
  (typeof privateIntegrationEnvironments)[number];

export const privateIntegrationAuthenticationMethods = [
  'oauth-2-client-credentials',
  'signed-webhook',
  'saml-2',
  'none',
] as const;
export type PrivateIntegrationAuthenticationMethod =
  (typeof privateIntegrationAuthenticationMethods)[number];

export const privateIntegrationIdempotencyModes = [
  'none',
  'event-identifier',
] as const;
export type PrivateIntegrationIdempotencyMode =
  (typeof privateIntegrationIdempotencyModes)[number];

export const privateIntegrationSignatureContracts = [
  'none',
  'hmac-sha256',
  'ed25519',
] as const;
export type PrivateIntegrationSignatureContract =
  (typeof privateIntegrationSignatureContracts)[number];

export type PrivateIntegrationPayloadSchema = Readonly<{
  type: 'object';
  required: readonly string[];
  properties: Readonly<
    Record<string, Readonly<{ type: 'string' | 'number' | 'boolean' }>>
  >;
}>;

export type PrivateIntegrationPlanFields = Readonly<{
  name: string;
  integrationType: PrivateIntegrationType;
  critical: boolean;
  businessPurpose: string;
  owner: string;
  dependency: string;
  environment: PrivateIntegrationEnvironment;
  authenticationMethod: PrivateIntegrationAuthenticationMethod;
  requiredScopes: readonly string[];
  endpoint: string;
  payloadSchema: PrivateIntegrationPayloadSchema;
  retryCount: number;
  timeoutMs: number;
  idempotencyMode: PrivateIntegrationIdempotencyMode;
  rateLimitPerMinute: number;
  signatureContract: PrivateIntegrationSignatureContract;
  monitoringOwner: string;
  rollbackPlan: string;
  fixtureVersion: PrivateIntegrationFixtureVersion;
  checkPolicyVersion: typeof PRIVATE_INTEGRATION_CHECK_POLICY_VERSION;
  runnerVersion: typeof PRIVATE_INTEGRATION_RUNNER_VERSION;
}>;

export type PrivateIntegrationPlanValidation =
  | Readonly<{ ok: true; value: PrivateIntegrationPlanFields }>
  | Readonly<{
      ok: false;
      reason: 'credential-like-value' | 'invalid-plan';
    }>;

const privateKey = /-----BEGIN [A-Z ]*PRIVATE KEY-----/i;
const bearerValue = /\bbearer\s+[a-z0-9._~+/=-]{12,}/i;
const jwtValue = /\beyJ[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}\./;
const opaqueTokenValue =
  /\b(?:(?:sk|pk|rk|whsec)[_-][a-z0-9_-]{16,}|(?:gh[pousr]_|github_pat_)[a-z0-9_]{16,}|AKIA[0-9A-Z]{16}|[a-f0-9]{40,})\b/i;
const residualValidNonNulPercentEscape = /%(?:0[1-9a-f]|[1-9a-f][0-9a-f])/iu;
const secretQueryKeys = new Set([
  'apikey',
  'accesstoken',
  'refreshtoken',
  'token',
  'password',
  'passwd',
  'credential',
  'credentials',
  'secret',
  'secrets',
  'clientsecret',
  'webhooksecret',
  'privatekey',
  'auth',
  'authentication',
  'authorization',
  'signature',
  'sig',
]);

function normalizedAssignmentName(value: string): string {
  return value.toLowerCase().replace(/[\s_-]/gu, '');
}

const assignmentKeyCharacters = new Set(
  `ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_%+.-[] \t\r\n"'`,
);
const sensitiveAssignmentRoots = new Set([
  'auth',
  'authentication',
  'authorization',
  'credential',
  'credentials',
  'jwt',
  'passwd',
  'passwds',
  'password',
  'passwords',
  'secret',
  'secrets',
  'sig',
  'signature',
  'signatures',
  'token',
  'tokens',
]);
const sensitiveAssignmentPairs = new Set([
  'api:key',
  'api:keys',
  'private:key',
  'private:keys',
  'webhook:secret',
  'webhook:secrets',
]);
const collapsedSensitiveAssignmentCombinations = [
  'apikey',
  'privatekey',
  'webhooksecret',
] as const;
const sensitiveAssignmentTerminalRoots = [
  'credential',
  'password',
  'passwd',
  'secret',
  'token',
  'jwt',
  'signature',
] as const;

function stripAssignmentKeySuffix(value: string): string | null {
  for (const suffix of ['value', 'key'] as const) {
    if (value.endsWith(suffix) && value.length > suffix.length)
      return value.slice(0, -suffix.length);
  }
  return null;
}

function normalizedAssignmentKeyIsSensitive(value: string): boolean {
  let candidate = value;
  for (;;) {
    if (
      sensitiveAssignmentTerminalRoots.some(
        (root) => candidate.endsWith(root) || candidate.endsWith(`${root}s`),
      ) ||
      collapsedSensitiveAssignmentCombinations.some(
        (combination) =>
          candidate.endsWith(combination) ||
          candidate.endsWith(`${combination}s`),
      )
    )
      return true;
    const withoutSuffix = stripAssignmentKeySuffix(candidate);
    if (withoutSuffix === null) return false;
    candidate = withoutSuffix;
  }
}

function assignmentTokenIsSensitive(value: string): boolean {
  let token = value;
  for (;;) {
    if (sensitiveAssignmentRoots.has(token)) return true;
    if (normalizedAssignmentKeyIsSensitive(token)) return true;
    const withoutSuffix = stripAssignmentKeySuffix(token);
    if (withoutSuffix === null) return false;
    token = withoutSuffix;
  }
}

/**
 * Classifies one assignment LHS by semantic key segments, not by a list of
 * complete labels. Malformed percent triplets become token boundaries after
 * the tolerant decoder has exposed every valid neighboring escape.
 */
export function privateIntegrationAssignmentKeyIsSensitive(
  value: string,
): boolean {
  const decoded = decodePrivateIntegrationBoundary(value);
  if (residualValidNonNulPercentEscape.test(decoded)) return true;
  const normalized = decoded
    .replace(/%[a-z0-9]{0,2}/giu, ' ')
    .replace(/([A-Z]+)([A-Z][a-z])/gu, '$1 $2')
    .replace(/([a-z0-9])([A-Z])/gu, '$1 $2')
    .toLowerCase();
  const tokens = normalized.split(/[^a-z0-9]+/u).filter(Boolean);
  if (tokens.some(assignmentTokenIsSensitive)) return true;
  if (normalizedAssignmentKeyIsSensitive(tokens.join(''))) return true;
  return tokens.some((token, index) => {
    const next = tokens[index + 1];
    return (
      next !== undefined && sensitiveAssignmentPairs.has(`${token}:${next}`)
    );
  });
}

function containsSensitiveAssignment(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] !== '=' && value[index] !== ':') continue;
    let start = index - 1;
    while (
      start >= 0 &&
      index - start <= 512 &&
      assignmentKeyCharacters.has(value[start] ?? '')
    )
      start -= 1;
    const lhs = value.slice(start + 1, index).trim();
    if (lhs !== '' && privateIntegrationAssignmentKeyIsSensitive(lhs))
      return true;
  }
  return false;
}

function compareStableKeys(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/**
 * Bounded tolerant form decoding mirrored byte-for-byte by migration 0031.
 * Every pass normalizes `+` and decodes valid `%HH` bytes while preserving
 * malformed escapes. This cannot throw, and valid secret syntax beside `%ZZ`
 * is still exposed to the boundary scanner.
 */
export function decodePrivateIntegrationBoundary(value: string): string {
  let current = value;
  for (let round = 0; round < 4; round += 1) {
    const normalized = current.replaceAll('+', ' ');
    let decoded = '';
    for (let index = 0; index < normalized.length; index += 1) {
      const pair = normalized.slice(index + 1, index + 3);
      const byte = Number.parseInt(pair, 16);
      if (
        normalized[index] === '%' &&
        /^[0-9a-f]{2}$/iu.test(pair) &&
        byte !== 0
      ) {
        decoded += String.fromCharCode(byte);
        index += 2;
      } else {
        decoded += normalized[index];
      }
    }
    if (decoded === current) return decoded;
    current = decoded;
  }
  return current;
}

/**
 * Shared fail-closed boundary for action, service, repository, and fixture input.
 * Authentication method names such as “OAuth 2.0” remain descriptive metadata;
 * assignments, values, user-info URLs, and secret-bearing query strings do not.
 */
export function containsCredentialLikeValue(value: string): boolean {
  const decoded = decodePrivateIntegrationBoundary(value.trim());
  if (
    residualValidNonNulPercentEscape.test(decoded) ||
    containsSensitiveAssignment(decoded) ||
    privateKey.test(decoded) ||
    bearerValue.test(decoded) ||
    jwtValue.test(decoded) ||
    opaqueTokenValue.test(decoded)
  ) {
    return true;
  }
  for (const match of decoded.matchAll(/https?:\/\/[^\s<>"']+/giu)) {
    try {
      const url = new URL(match[0]);
      if (url.username !== '' || url.password !== '') return true;
      if (
        [...url.searchParams.keys()].some((key) =>
          secretQueryKeys.has(normalizedAssignmentName(key)),
        )
      )
        return true;
    } catch {
      return true;
    }
  }
  return false;
}

/** One insertion-order-independent serialization contract for persisted plans. */
export function stablePrivateIntegrationSerialize(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    const serialized = JSON.stringify(value);
    if (serialized === undefined)
      throw new TypeError(
        'Private integration value is not JSON serializable.',
      );
    return serialized;
  }
  if (Array.isArray(value))
    return `[${value.map(stablePrivateIntegrationSerialize).join(',')}]`;
  return `{${Object.entries(value)
    .sort(([left], [right]) => compareStableKeys(left, right))
    .map(
      ([key, nested]) =>
        `${JSON.stringify(key)}:${stablePrivateIntegrationSerialize(nested)}`,
    )
    .join(',')}}`;
}

export type PrivateIntegrationEndpointPolicy =
  | Readonly<{ ok: true; endpoint: string }>
  | Readonly<{
      ok: false;
      reason:
        | 'credentials'
        | 'encoding'
        | 'fragment'
        | 'host'
        | 'port'
        | 'protocol'
        | 'query'
        | 'syntax';
    }>;

const reservedEndpointSyntax =
  /^https:\/\/(?:(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:invalid|example)|example\.com)(?::443)?(?:\/[a-z0-9._~!$&'()*+,;=:@/-]*)?$/iu;

/**
 * Canonical synthetic endpoint contract mirrored by migration 0029.
 * Percent-encoding is intentionally excluded so URL delimiter smuggling cannot
 * create a different PostgreSQL and WHATWG interpretation.
 */
export function privateIntegrationEndpointPolicy(
  value: string,
): PrivateIntegrationEndpointPolicy {
  const endpoint = value.trim();
  if (endpoint.includes('%')) return { ok: false, reason: 'encoding' };
  try {
    const url = new URL(endpoint);
    const hostname = url.hostname.toLowerCase();
    if (url.protocol !== 'https:') return { ok: false, reason: 'protocol' };
    if (url.username !== '' || url.password !== '')
      return { ok: false, reason: 'credentials' };
    if (url.search !== '') return { ok: false, reason: 'query' };
    if (url.hash !== '') return { ok: false, reason: 'fragment' };
    if (url.port !== '' && url.port !== '443')
      return { ok: false, reason: 'port' };
    const reservedHost =
      hostname === 'example.com' ||
      /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:invalid|example)$/u.test(
        hostname,
      );
    if (!reservedHost) {
      return { ok: false, reason: 'host' };
    }
    if (!reservedEndpointSyntax.test(endpoint))
      return { ok: false, reason: 'syntax' };
    return { ok: true, endpoint: url.href };
  } catch {
    return { ok: false, reason: 'syntax' };
  }
}

function normalizedText(
  value: string,
  minimum: number,
  maximum: number,
): string | null {
  const normalized = value.trim();
  return normalized.length >= minimum && normalized.length <= maximum
    ? normalized
    : null;
}

function payloadSchemaKeyContainsCredentialLikeValue(key: string): boolean {
  return containsCredentialLikeValue(`${key}=synthetic-value`);
}

function normalizePayloadSchema(
  value: PrivateIntegrationPayloadSchema,
): PrivateIntegrationPayloadSchema | null {
  if (
    typeof value !== 'object' ||
    value === null ||
    value.type !== 'object' ||
    !Array.isArray(value.required) ||
    typeof value.properties !== 'object' ||
    value.properties === null ||
    Object.keys(value).length !== 3
  )
    return null;
  const propertyEntries = Object.entries(value.properties).sort(
    ([left], [right]) => compareStableKeys(left, right),
  );
  if (propertyEntries.length === 0 || propertyEntries.length > 100) return null;
  const properties: Record<
    string,
    Readonly<{ type: 'string' | 'number' | 'boolean' }>
  > = {};
  for (const [key, definition] of propertyEntries) {
    if (
      !/^[A-Za-z][A-Za-z0-9_-]{0,119}$/u.test(key) ||
      payloadSchemaKeyContainsCredentialLikeValue(key) ||
      typeof definition !== 'object' ||
      definition === null ||
      Object.keys(definition).length !== 1 ||
      !['string', 'number', 'boolean'].includes(definition.type)
    )
      return null;
    properties[key] = definition;
  }
  const required = [...new Set(value.required)].sort();
  if (
    required.length === 0 ||
    required.length > propertyEntries.length ||
    required.some(
      (key) => typeof key !== 'string' || !Object.hasOwn(properties, key),
    )
  )
    return null;
  return { type: 'object', required, properties };
}

export function privateIntegrationPlanProjection(
  plan: PrivateIntegrationPlanFields,
): PrivateIntegrationPlanFields {
  const properties = Object.fromEntries(
    Object.entries(plan.payloadSchema.properties).sort(([left], [right]) =>
      compareStableKeys(left, right),
    ),
  );
  return {
    name: plan.name,
    integrationType: plan.integrationType,
    critical: plan.critical,
    businessPurpose: plan.businessPurpose,
    owner: plan.owner,
    dependency: plan.dependency,
    environment: plan.environment,
    authenticationMethod: plan.authenticationMethod,
    requiredScopes: [...plan.requiredScopes].sort(),
    endpoint: plan.endpoint,
    payloadSchema: {
      type: 'object',
      required: [...plan.payloadSchema.required].sort(),
      properties,
    },
    retryCount: plan.retryCount,
    timeoutMs: plan.timeoutMs,
    idempotencyMode: plan.idempotencyMode,
    rateLimitPerMinute: plan.rateLimitPerMinute,
    signatureContract: plan.signatureContract,
    monitoringOwner: plan.monitoringOwner,
    rollbackPlan: plan.rollbackPlan,
    fixtureVersion: plan.fixtureVersion,
    checkPolicyVersion: plan.checkPolicyVersion,
    runnerVersion: plan.runnerVersion,
  };
}

export function privateIntegrationPlansEqual(
  left: PrivateIntegrationPlanFields,
  right: PrivateIntegrationPlanFields,
): boolean {
  return (
    stablePrivateIntegrationSerialize(
      privateIntegrationPlanProjection(left),
    ) ===
    stablePrivateIntegrationSerialize(privateIntegrationPlanProjection(right))
  );
}

export function validatePrivateIntegrationPlan(
  input: PrivateIntegrationPlanFields,
  options: Readonly<{ historical?: boolean }> = {},
): PrivateIntegrationPlanValidation {
  if (
    typeof input.payloadSchema === 'object' &&
    input.payloadSchema !== null &&
    typeof input.payloadSchema.properties === 'object' &&
    input.payloadSchema.properties !== null &&
    Object.keys(input.payloadSchema.properties).some((key) =>
      payloadSchemaKeyContainsCredentialLikeValue(key),
    )
  ) {
    return { ok: false, reason: 'credential-like-value' };
  }
  const textValues = [
    input.name,
    input.businessPurpose,
    input.owner,
    input.dependency,
    ...input.requiredScopes,
    input.endpoint,
    input.monitoringOwner,
    input.rollbackPlan,
  ];
  if (textValues.some(containsCredentialLikeValue)) {
    return { ok: false, reason: 'credential-like-value' };
  }

  const name = normalizedText(input.name, 2, 180);
  const businessPurpose = normalizedText(input.businessPurpose, 8, 2_000);
  const owner = normalizedText(input.owner, 2, 160);
  const dependency = normalizedText(input.dependency, 2, 1_000);
  const payloadSchema = normalizePayloadSchema(input.payloadSchema);
  const monitoringOwner = normalizedText(input.monitoringOwner, 2, 160);
  const rollbackPlan = normalizedText(input.rollbackPlan, 8, 2_000);
  const scopes = [
    ...new Set(input.requiredScopes.map((scope) => scope.trim())),
  ];
  const endpoint = privateIntegrationEndpointPolicy(input.endpoint);
  const fixtureVersionIsValid = options.historical
    ? privateIntegrationSupportedFixtureVersions.includes(input.fixtureVersion)
    : input.fixtureVersion === PRIVATE_INTEGRATION_FIXTURE_VERSION;
  if (
    name === null ||
    businessPurpose === null ||
    owner === null ||
    dependency === null ||
    payloadSchema === null ||
    monitoringOwner === null ||
    rollbackPlan === null ||
    scopes.length === 0 ||
    scopes.length > 30 ||
    scopes.some((scope) => scope.length < 1 || scope.length > 120) ||
    !endpoint.ok ||
    !Number.isSafeInteger(input.timeoutMs) ||
    input.timeoutMs < 100 ||
    input.timeoutMs > 120_000 ||
    !Number.isSafeInteger(input.retryCount) ||
    input.retryCount < 0 ||
    input.retryCount > 10 ||
    !Number.isSafeInteger(input.rateLimitPerMinute) ||
    input.rateLimitPerMinute < 1 ||
    input.rateLimitPerMinute > 100_000 ||
    !privateIntegrationEnvironments.includes(input.environment) ||
    !privateIntegrationAuthenticationMethods.includes(
      input.authenticationMethod,
    ) ||
    !privateIntegrationIdempotencyModes.includes(input.idempotencyMode) ||
    !privateIntegrationSignatureContracts.includes(input.signatureContract) ||
    !privateIntegrationTypes.includes(input.integrationType) ||
    !fixtureVersionIsValid ||
    !(options.historical
      ? privateIntegrationSupportedCheckPolicyVersions.includes(
          input.checkPolicyVersion,
        )
      : input.checkPolicyVersion ===
        PRIVATE_INTEGRATION_CHECK_POLICY_VERSION) ||
    !(options.historical
      ? privateIntegrationSupportedRunnerVersions.includes(input.runnerVersion)
      : input.runnerVersion === PRIVATE_INTEGRATION_RUNNER_VERSION)
  ) {
    return { ok: false, reason: 'invalid-plan' };
  }

  return {
    ok: true,
    value: {
      ...input,
      name,
      businessPurpose,
      owner,
      dependency,
      requiredScopes: scopes,
      endpoint: endpoint.endpoint,
      payloadSchema,
      monitoringOwner,
      rollbackPlan,
    },
  };
}

export type PrivateIntegrationRunPins = Readonly<{
  integrationPlanVersion: number;
  fixtureVersion: PrivateIntegrationFixtureVersion;
  checkPolicyVersion: typeof PRIVATE_INTEGRATION_CHECK_POLICY_VERSION;
  runnerVersion: typeof PRIVATE_INTEGRATION_RUNNER_VERSION;
}>;

export type PrivateIntegrationMockResult = Readonly<{
  checkType: PrivateIntegrationCheckType;
  outcome: 'passed' | 'failed';
  attempts: number;
  evidenceCode: string;
  pins: PrivateIntegrationRunPins;
}>;

export type PrivateIntegrationFixtureContract = Readonly<{
  endpointPath: string;
  authenticationMethod: PrivateIntegrationAuthenticationMethod;
  requiredScopes: readonly string[];
  payloadKey: string;
  happyPayload: Readonly<Record<string, string>>;
  malformedPayload: Readonly<Record<string, string>>;
  duplicateIdentifier: string;
  signatureContract: PrivateIntegrationSignatureContract;
}>;

type SyntheticFixture = Readonly<{
  contracts: Readonly<
    Record<PrivateIntegrationType, PrivateIntegrationFixtureContract>
  >;
  rateLimitBurst: number;
  responseDelayMs: number;
  retryStatuses: readonly number[];
}>;

const privateIntegrationFixtures: Readonly<
  Record<PrivateIntegrationFixtureVersion, SyntheticFixture>
> = {
  1: {
    contracts: {
      'rest-api': {
        endpointPath: '/v1/resources',
        authenticationMethod: 'oauth-2-client-credentials',
        requiredScopes: ['resources:read'],
        payloadKey: 'resourceId',
        happyPayload: { resourceId: 'fictional-resource-0042' },
        malformedPayload: { fictionalOther: 'missing-resource-id' },
        duplicateIdentifier: 'fictional-resource-0042',
        signatureContract: 'hmac-sha256',
      },
      'outbound-webhook': {
        endpointPath: '/v1/events',
        authenticationMethod: 'oauth-2-client-credentials',
        requiredScopes: ['events:write'],
        payloadKey: 'syntheticId',
        happyPayload: { syntheticId: 'fictional-event-0042' },
        malformedPayload: { fictionalOther: 'missing-required-key' },
        duplicateIdentifier: 'fictional-event-0042',
        signatureContract: 'hmac-sha256',
      },
      'inbound-webhook': {
        endpointPath: '/v1/inbound-events',
        authenticationMethod: 'signed-webhook',
        requiredScopes: ['events:receive'],
        payloadKey: 'deliveryId',
        happyPayload: { deliveryId: 'fictional-delivery-0042' },
        malformedPayload: { fictionalOther: 'missing-delivery-id' },
        duplicateIdentifier: 'fictional-delivery-0042',
        signatureContract: 'hmac-sha256',
      },
      sso: {
        endpointPath: '/v1/sso/assertions',
        authenticationMethod: 'saml-2',
        requiredScopes: ['assertions:consume'],
        payloadKey: 'assertionId',
        happyPayload: { assertionId: 'fictional-assertion-0042' },
        malformedPayload: { fictionalOther: 'missing-assertion-id' },
        duplicateIdentifier: 'fictional-assertion-0042',
        signatureContract: 'ed25519',
      },
      'scheduled-file-exchange': {
        endpointPath: '/v1/file-exchanges',
        authenticationMethod: 'oauth-2-client-credentials',
        requiredScopes: ['files:exchange'],
        payloadKey: 'transferId',
        happyPayload: { transferId: 'fictional-transfer-0042' },
        malformedPayload: { fictionalOther: 'missing-transfer-id' },
        duplicateIdentifier: 'fictional-transfer-0042',
        signatureContract: 'ed25519',
      },
      'analytics-export': {
        endpointPath: '/v1/analytics-exports',
        authenticationMethod: 'oauth-2-client-credentials',
        requiredScopes: ['analytics:export'],
        payloadKey: 'exportId',
        happyPayload: { exportId: 'fictional-export-0042' },
        malformedPayload: { fictionalOther: 'missing-export-id' },
        duplicateIdentifier: 'fictional-export-0042',
        signatureContract: 'hmac-sha256',
      },
    },
    responseDelayMs: 6_000,
    retryStatuses: [503, 202],
    rateLimitBurst: 3,
  },
  2: {
    contracts: {
      'rest-api': {
        endpointPath: '/v2/resources',
        authenticationMethod: 'oauth-2-client-credentials',
        requiredScopes: ['resources:inspect'],
        payloadKey: 'fixtureId',
        happyPayload: { fixtureId: 'fictional-rest-fixture-0099' },
        malformedPayload: { resourceId: 'old-contract-key' },
        duplicateIdentifier: 'fictional-rest-fixture-0099',
        signatureContract: 'ed25519',
      },
      'outbound-webhook': {
        endpointPath: '/v2/events',
        authenticationMethod: 'oauth-2-client-credentials',
        requiredScopes: ['events:deliver'],
        payloadKey: 'fixtureId',
        happyPayload: { fixtureId: 'fictional-fixture-0099' },
        malformedPayload: { syntheticId: 'old-contract-key' },
        duplicateIdentifier: 'fictional-fixture-0099',
        signatureContract: 'ed25519',
      },
      'inbound-webhook': {
        endpointPath: '/v2/inbound-events',
        authenticationMethod: 'signed-webhook',
        requiredScopes: ['events:accept'],
        payloadKey: 'fixtureId',
        happyPayload: { fixtureId: 'fictional-inbound-fixture-0099' },
        malformedPayload: { deliveryId: 'old-contract-key' },
        duplicateIdentifier: 'fictional-inbound-fixture-0099',
        signatureContract: 'ed25519',
      },
      sso: {
        endpointPath: '/v2/sso/assertions',
        authenticationMethod: 'saml-2',
        requiredScopes: ['assertions:verify'],
        payloadKey: 'fixtureId',
        happyPayload: { fixtureId: 'fictional-sso-fixture-0099' },
        malformedPayload: { assertionId: 'old-contract-key' },
        duplicateIdentifier: 'fictional-sso-fixture-0099',
        signatureContract: 'ed25519',
      },
      'scheduled-file-exchange': {
        endpointPath: '/v2/file-exchanges',
        authenticationMethod: 'oauth-2-client-credentials',
        requiredScopes: ['files:deliver'],
        payloadKey: 'fixtureId',
        happyPayload: { fixtureId: 'fictional-file-fixture-0099' },
        malformedPayload: { transferId: 'old-contract-key' },
        duplicateIdentifier: 'fictional-file-fixture-0099',
        signatureContract: 'ed25519',
      },
      'analytics-export': {
        endpointPath: '/v2/analytics-exports',
        authenticationMethod: 'oauth-2-client-credentials',
        requiredScopes: ['analytics:deliver'],
        payloadKey: 'fixtureId',
        happyPayload: { fixtureId: 'fictional-analytics-fixture-0099' },
        malformedPayload: { exportId: 'old-contract-key' },
        duplicateIdentifier: 'fictional-analytics-fixture-0099',
        signatureContract: 'ed25519',
      },
    },
    responseDelayMs: 4_000,
    retryStatuses: [503, 503, 202],
    rateLimitBurst: 10,
  },
};

export function privateIntegrationFixtureContractForType(
  fixtureVersion: PrivateIntegrationFixtureVersion,
  integrationType: PrivateIntegrationType,
): PrivateIntegrationFixtureContract {
  return privateIntegrationFixtures[fixtureVersion].contracts[integrationType];
}

function schemaAccepts(
  schema: PrivateIntegrationPayloadSchema,
  payload: Readonly<Record<string, string>>,
): boolean {
  return schema.required.every(
    (key) =>
      Object.hasOwn(payload, key) &&
      typeof payload[key] === schema.properties[key]?.type,
  );
}

function evaluateMockCheck(
  checkType: PrivateIntegrationCheckType,
  plan: PrivateIntegrationPlanFields,
  fixture: SyntheticFixture,
): Readonly<{ passed: boolean; attempts: number; code: string }> {
  const endpoint = privateIntegrationEndpointPolicy(plan.endpoint);
  const contract = fixture.contracts[plan.integrationType];
  const schema = plan.payloadSchema;
  const evaluations: Readonly<
    Record<
      PrivateIntegrationCheckType,
      Readonly<{ passed: boolean; attempts: number }>
    >
  > = {
    connectivity: {
      passed:
        endpoint.ok &&
        new URL(endpoint.endpoint).pathname === contract.endpointPath &&
        privateIntegrationEnvironments.includes(plan.environment),
      attempts: 1,
    },
    'authentication-contract': {
      passed:
        plan.authenticationMethod === contract.authenticationMethod &&
        contract.requiredScopes.every((scope) =>
          plan.requiredScopes.includes(scope),
        ),
      attempts: 1,
    },
    schema: {
      passed:
        schema.type === 'object' &&
        schema.required.includes(contract.payloadKey) &&
        schema.properties[contract.payloadKey]?.type === 'string',
      attempts: 1,
    },
    'happy-path': {
      passed: schemaAccepts(schema, contract.happyPayload) && endpoint.ok,
      attempts: 1,
    },
    'malformed-payload': {
      passed: !schemaAccepts(schema, contract.malformedPayload),
      attempts: 1,
    },
    timeout: {
      passed: plan.timeoutMs < fixture.responseDelayMs,
      attempts: 1,
    },
    retry: {
      passed:
        plan.retryCount + 1 >= fixture.retryStatuses.length &&
        fixture.retryStatuses.at(-1) === 202,
      attempts: fixture.retryStatuses.length,
    },
    'duplicate-delivery': {
      passed:
        plan.idempotencyMode === 'event-identifier' &&
        contract.duplicateIdentifier ===
          Object.values(contract.happyPayload)[0],
      attempts: 2,
    },
    'rate-limit': {
      passed: plan.rateLimitPerMinute >= fixture.rateLimitBurst,
      attempts: 1,
    },
    'signature-failure': {
      passed: plan.signatureContract === contract.signatureContract,
      attempts: 1,
    },
  };
  const evaluation = evaluations[checkType];
  return {
    ...evaluation,
    code: `${checkType}:${evaluation.passed ? 'matched' : 'mismatch'}`,
  };
}

export function executePrivateIntegrationMockCheck(
  checkType: PrivateIntegrationCheckType,
  plan: PrivateIntegrationPlanFields,
  pins: PrivateIntegrationRunPins,
): PrivateIntegrationMockResult {
  if (
    !privateIntegrationCheckTypes.includes(checkType) ||
    !Number.isSafeInteger(pins.integrationPlanVersion) ||
    pins.integrationPlanVersion < 1 ||
    !privateIntegrationSupportedFixtureVersions.includes(pins.fixtureVersion) ||
    !privateIntegrationSupportedCheckPolicyVersions.includes(
      pins.checkPolicyVersion,
    ) ||
    !privateIntegrationSupportedRunnerVersions.includes(pins.runnerVersion)
  ) {
    throw new TypeError('Mock execution pins are invalid.');
  }
  const validation = validatePrivateIntegrationPlan(plan, { historical: true });
  if (!validation.ok) throw new TypeError('Mock execution plan is invalid.');
  const evaluation = evaluateMockCheck(
    checkType,
    validation.value,
    privateIntegrationFixtures[pins.fixtureVersion],
  );
  return {
    checkType,
    outcome: evaluation.passed ? 'passed' : 'failed',
    attempts: evaluation.attempts,
    evidenceCode: `fixture-v${pins.fixtureVersion}:${evaluation.code}`,
    pins,
  };
}

export type PrivateIntegrationEvidenceRun = Readonly<{
  id: string;
  checkType: PrivateIntegrationCheckType;
  outcome: 'passed' | 'failed';
  integrationPlanVersion: number;
  fixtureVersion: number;
  checkPolicyVersion: number;
  runnerVersion: number;
  executedAt: string;
}>;

export type PrivateIntegrationReadinessItem = Readonly<{
  checkType: PrivateIntegrationCheckType;
  state: 'passing' | 'missing' | 'failing' | 'stale';
  runId: string | null;
}>;

export function privateIntegrationReadiness(
  requiredPins: PrivateIntegrationRunPins,
  runs: readonly PrivateIntegrationEvidenceRun[],
  systemRequiredVersions: PrivateIntegrationRequiredVersions = PRIVATE_INTEGRATION_REQUIRED_VERSIONS,
) {
  const items: readonly PrivateIntegrationReadinessItem[] =
    privateIntegrationCheckTypes.map((checkType) => {
      const checkRuns = [
        ...runs.filter((run) => run.checkType === checkType),
      ].sort(
        (left, right) =>
          right.executedAt.localeCompare(left.executedAt) ||
          right.id.localeCompare(left.id),
      );
      const current = checkRuns.find(
        (run) =>
          run.integrationPlanVersion === requiredPins.integrationPlanVersion &&
          run.fixtureVersion === requiredPins.fixtureVersion &&
          run.checkPolicyVersion === requiredPins.checkPolicyVersion &&
          run.runnerVersion === requiredPins.runnerVersion &&
          run.fixtureVersion === systemRequiredVersions.fixtureVersion &&
          run.checkPolicyVersion ===
            systemRequiredVersions.checkPolicyVersion &&
          run.runnerVersion === systemRequiredVersions.runnerVersion,
      );
      if (current !== undefined) {
        return {
          checkType,
          state: current.outcome === 'passed' ? 'passing' : 'failing',
          runId: current.id,
        };
      }
      const historical = checkRuns[0];
      return historical === undefined
        ? { checkType, state: 'missing', runId: null }
        : { checkType, state: 'stale', runId: historical.id };
    });
  return {
    status: items.every(({ state }) => state === 'passing')
      ? ('ready' as const)
      : ('blocked' as const),
    items,
    missing: items.filter(({ state }) => state === 'missing'),
    failing: items.filter(({ state }) => state === 'failing'),
    stale: items.filter(({ state }) => state === 'stale'),
  };
}
export type ContractScenario =
  | 'happy-path'
  | 'malformed-payload'
  | 'timeout'
  | 'retry'
  | 'duplicate-delivery'
  | 'rate-limit'
  | 'signature-failure';
export type ContractTestResult = Readonly<{
  scenario: ContractScenario;
  passed: boolean;
  attempts: number;
  idempotencyKey?: string;
  evidence: string;
}>;

export function integrationReadiness(checks: readonly IntegrationCheck[]) {
  const required = checks.filter(({ required }) => required);
  const failedRequired = required.filter(({ passed }) => !passed);
  return {
    status:
      failedRequired.length === 0 ? ('ready' as const) : ('blocked' as const),
    passedRequired: required.length - failedRequired.length,
    requiredTotal: required.length,
    failedRequired,
  };
}

export function executeMockContractScenario(
  scenario: ContractScenario,
): ContractTestResult {
  const outcomes: Record<ContractScenario, ContractTestResult> = {
    'happy-path': {
      scenario,
      passed: true,
      attempts: 1,
      evidence: 'Synthetic 202 response matched schema v1.',
    },
    'malformed-payload': {
      scenario,
      passed: true,
      attempts: 1,
      evidence: 'Malformed fixture rejected with safe 400 response.',
    },
    timeout: {
      scenario,
      passed: true,
      attempts: 3,
      evidence: 'Three bounded attempts ended in a recorded timeout.',
    },
    retry: {
      scenario,
      passed: true,
      attempts: 2,
      evidence: 'Transient 503 retried once with deterministic backoff.',
    },
    'duplicate-delivery': {
      scenario,
      passed: true,
      attempts: 2,
      idempotencyKey: 'synthetic-event-0042',
      evidence:
        'Second delivery returned the original receipt without a second mutation.',
    },
    'rate-limit': {
      scenario,
      passed: true,
      attempts: 2,
      evidence: 'Synthetic 429 respected Retry-After before one retry.',
    },
    'signature-failure': {
      scenario,
      passed: true,
      attempts: 1,
      evidence: 'Invalid synthetic signature rejected before payload handling.',
    },
  };
  return outcomes[scenario];
}
