import { describe, expect, it } from 'vitest';

import {
  GUIDED_TOUR_VERSION,
  guidedTourSteps,
  moveGuidedTour,
  parseGuidedTourProgress,
  startGuidedTour,
} from '../../domain/guided-tour';

describe('guided implementation tour', () => {
  it('defines exactly five contextual steps totalling five minutes', () => {
    expect(guidedTourSteps).toHaveLength(5);
    expect(
      guidedTourSteps.reduce((total, step) => total + step.durationMinutes, 0),
    ).toBe(5);
    expect(new Set(guidedTourSteps.map(({ href }) => href)).size).toBe(5);
  });

  it('advances, reverses, and completes without escaping the step range', () => {
    const started = startGuidedTour();
    expect(moveGuidedTour(started, 'previous').stepIndex).toBe(0);
    let progress = started;
    for (let index = 0; index < guidedTourSteps.length; index += 1)
      progress = moveGuidedTour(progress, 'next');
    expect(progress).toEqual({
      version: GUIDED_TOUR_VERSION,
      status: 'completed',
      stepIndex: 4,
    });
  });

  it('fails closed for malformed, stale, or out-of-range saved progress', () => {
    expect(parseGuidedTourProgress(null)).toBeNull();
    expect(parseGuidedTourProgress('{not-json')).toBeNull();
    expect(
      parseGuidedTourProgress(
        JSON.stringify({ version: 0, status: 'active', stepIndex: 0 }),
      ),
    ).toBeNull();
    expect(
      parseGuidedTourProgress(
        JSON.stringify({
          version: GUIDED_TOUR_VERSION,
          status: 'active',
          stepIndex: 5,
        }),
      ),
    ).toBeNull();
  });
});
