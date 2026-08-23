import { describe, expect, it } from 'vitest';

import {
  adoptionTrend,
  requirementTrainingCoverage,
  summarizeTraining,
} from '../../domain/training-adoption';
import { juniperDiscoverySeed } from '../../fixtures/juniper-discovery';
import { juniperTrainingAdoptionSeed } from '../../fixtures/juniper-training-adoption';

describe('training and adoption evidence', () => {
  it('calculates attendance and completion without blending adoption', () => {
    expect(summarizeTraining(juniperTrainingAdoptionSeed.sessions)).toEqual({
      invited: 54,
      attended: 49,
      completed: 45,
      attendanceRate: 91,
      completionRate: 83,
      feedbackAverage: 4.7,
    });
    expect(adoptionTrend(juniperTrainingAdoptionSeed.metrics[0]!).current).toBe(
      91,
    );
  });

  it('makes requirement-to-training coverage explicit', () => {
    expect(
      requirementTrainingCoverage(
        juniperDiscoverySeed.requirements.map(({ id }) => id),
        juniperTrainingAdoptionSeed.assets,
      ),
    ).toMatchObject({
      coveredCount: 4,
      requirementCount: 4,
      complete: true,
      uncoveredRequirementIds: [],
    });
  });

  it('retains source, caveat, cadence, owner, and pre-go-live definition for every metric', () => {
    for (const metric of juniperTrainingAdoptionSeed.metrics) {
      expect(metric).toMatchObject({
        source: expect.any(String),
        caveat: expect.any(String),
        cadence: 'Weekly',
        owner: expect.any(String),
      });
      expect(metric.definedAt < metric.measurements[0]!.measuredAt).toBe(true);
    }
  });

  it('handles improving decrease-direction metrics without reversing measurements', () => {
    expect(
      adoptionTrend(juniperTrainingAdoptionSeed.metrics[4]!),
    ).toMatchObject({ current: 5, change: -13, targetMet: true });
  });
});
