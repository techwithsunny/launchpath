import { describe, expect, it } from 'vitest';

import {
  executeMockContractScenario,
  integrationReadiness,
} from '../../domain/integration-readiness';
import { juniperIntegrationSeed } from '../../fixtures/juniper-integrations';

describe('integration readiness', () => {
  it('blocks Ready when any required check fails', () => {
    expect(
      integrationReadiness(juniperIntegrationSeed.integrations[0].checks),
    ).toMatchObject({ status: 'ready', passedRequired: 11 });
    expect(
      integrationReadiness(juniperIntegrationSeed.integrations[1].checks),
    ).toMatchObject({
      status: 'blocked',
      failedRequired: [{ label: 'Observability' }],
    });
  });

  it.each([
    'happy-path',
    'malformed-payload',
    'timeout',
    'retry',
    'duplicate-delivery',
    'rate-limit',
    'signature-failure',
  ] as const)('runs deterministic %s contract fixture', (scenario) => {
    expect(executeMockContractScenario(scenario)).toEqual(
      executeMockContractScenario(scenario),
    );
    expect(executeMockContractScenario(scenario).passed).toBe(true);
  });

  it('makes retry attempts and duplicate-delivery idempotency visible', () => {
    expect(executeMockContractScenario('retry')).toMatchObject({ attempts: 2 });
    expect(executeMockContractScenario('duplicate-delivery')).toMatchObject({
      attempts: 2,
      idempotencyKey: 'synthetic-event-0042',
    });
  });
});
