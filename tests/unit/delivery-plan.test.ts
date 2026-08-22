import { describe, expect, it } from 'vitest';

import {
  criticalRiskGate,
  deriveDeliveryPlan,
  validateTaskDependencies,
  type PlanRisk,
} from '../../domain/delivery-plan';
import { juniperPlanSeed } from '../../fixtures/juniper-plan';

describe('delivery plan policy', () => {
  it('derives timeline status from dates, actuals, and dependencies', () => {
    const result = deriveDeliveryPlan({
      asOf: juniperPlanSeed.evaluatedAt,
      milestones: juniperPlanSeed.milestones,
      tasks: juniperPlanSeed.tasks,
      risks: juniperPlanSeed.risks,
    });
    expect(result).toMatchObject({
      ok: true,
      value: {
        milestones: [
          { derivedStatus: 'complete' },
          { derivedStatus: 'complete' },
          { derivedStatus: 'complete' },
          { derivedStatus: 'at-risk' },
          { derivedStatus: 'blocked' },
          { derivedStatus: 'blocked' },
        ],
      },
    });
  });

  it('rejects circular task dependencies', () => {
    const firstSource = juniperPlanSeed.tasks[0]!;
    const secondSource = juniperPlanSeed.tasks[1]!;
    const first = {
      ...firstSource,
      dependencyIds: [secondSource.id],
    };
    const second = {
      ...secondSource,
      dependencyIds: [firstSource.id],
    };
    expect(validateTaskDependencies([first, second])).toMatchObject({
      ok: false,
      error: { code: 'invariant-violation' },
    });
  });

  it('activates the readiness gate for an unowned or unmitigated critical risk', () => {
    const source = juniperPlanSeed.risks[0]!;
    const risk: PlanRisk = {
      ...source,
      impact: 'critical',
      ownerId: null,
      mitigation: null,
    };
    expect(criticalRiskGate([risk])).toMatchObject({
      active: true,
      gateId: 'unowned-unmitigated-critical-risk',
    });
    expect(criticalRiskGate(juniperPlanSeed.risks)).toMatchObject({
      active: false,
    });
  });

  it('rolls up overdue customer actions from scoped task records', () => {
    const result = deriveDeliveryPlan({
      asOf: juniperPlanSeed.evaluatedAt,
      milestones: juniperPlanSeed.milestones,
      tasks: juniperPlanSeed.tasks,
      risks: juniperPlanSeed.risks,
    });
    expect(result).toMatchObject({
      ok: true,
      value: {
        rollups: { overdueCustomerActions: [{ kind: 'customer-action' }] },
      },
    });
  });
});
