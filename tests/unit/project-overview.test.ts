import { describe, expect, it } from 'vitest';

import { juniperMetricsSeed } from '../../fixtures/juniper-metrics';
import { buildProjectOverview } from '../../modules/projects/overview';

describe('Juniper Metrics project overview', () => {
  it('derives every overview figure from its detail records', () => {
    const overview = buildProjectOverview(juniperMetricsSeed);

    expect(overview.summary).toEqual({
      blockerCount: overview.blockers.length,
      decisionCount: overview.decisionsDue.length,
      customerActionCount: overview.customerActions.length,
      overdueCustomerActionCount: 1,
      unownedCriticalRiskCount: 0,
      completedMilestoneCount: overview.milestones.filter(
        (milestone) => milestone.status === 'complete',
      ).length,
      milestoneCount: overview.milestones.length,
    });
    expect(overview.summary).toEqual({
      blockerCount: 1,
      decisionCount: 2,
      customerActionCount: 2,
      overdueCustomerActionCount: 1,
      unownedCriticalRiskCount: 0,
      completedMilestoneCount: 3,
      milestoneCount: 6,
    });
  });

  it('orders recent activity deterministically', () => {
    const overview = buildProjectOverview(juniperMetricsSeed);

    expect(overview.recentActivity.map((event) => event.occurredAt)).toEqual([
      '2026-08-28T16:10:00.000Z',
      '2026-08-24T11:00:00.000Z',
      '2026-08-14T15:30:00.000Z',
    ]);
  });

  it('fails closed when a referenced owner is absent', () => {
    const incompleteSeed = {
      ...juniperMetricsSeed,
      stakeholders: juniperMetricsSeed.stakeholders.filter(
        (person) => person.id !== juniperMetricsSeed.project.ownerStakeholderId,
      ),
    };

    expect(() => buildProjectOverview(incompleteSeed)).toThrow(
      'does not contain the project owner',
    );
  });
});
