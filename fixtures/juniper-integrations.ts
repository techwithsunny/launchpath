import { deterministicId } from '../domain/determinism';
import {
  executeMockContractScenario,
  type IntegrationCheck,
} from '../domain/integration-readiness';
import { juniperMetricsSeed } from './juniper-metrics';

const checkLabels = [
  'API documentation',
  'Scopes',
  'Credential reference',
  'Connectivity',
  'Ownership',
  'Retry policy',
  'Idempotency',
  'Observability',
  'Error handling',
  'Throttling',
  'Security review',
] as const;
const checks = (name: string, failing?: string) =>
  checkLabels.map((label) => ({
    id: deterministicId<'integration-check'>(
      'integration-check',
      `${name} ${label}`,
    ),
    label,
    required: true,
    passed: label !== failing,
    evidence:
      label === 'Credential reference'
        ? 'Secret-manager alias configured; no credential value stored.'
        : label === failing
          ? 'Required evidence is missing.'
          : `${label} evidence recorded against synthetic fixture v1.`,
  })) satisfies readonly IntegrationCheck[];

export const juniperIntegrationSeed = {
  projectId: juniperMetricsSeed.project.id,
  integrations: [
    {
      id: deterministicId<'integration'>('integration', 'Juniper RelayCRM API'),
      name: 'RelayCRM customer API',
      kind: 'api',
      critical: true,
      owner: 'Integration lead',
      fixtureVersion: 1,
      checks: checks('RelayCRM'),
      tests: (
        [
          'happy-path',
          'malformed-payload',
          'timeout',
          'retry',
          'duplicate-delivery',
          'rate-limit',
        ] as const
      ).map(executeMockContractScenario),
    },
    {
      id: deterministicId<'integration'>(
        'integration',
        'Juniper Billing webhook',
      ),
      name: 'Billing status webhook',
      kind: 'webhook',
      critical: true,
      owner: 'Platform lead',
      fixtureVersion: 1,
      checks: checks('Billing webhook', 'Observability'),
      tests: (
        [
          'happy-path',
          'malformed-payload',
          'retry',
          'duplicate-delivery',
          'signature-failure',
        ] as const
      ).map(executeMockContractScenario),
    },
  ],
} as const;
