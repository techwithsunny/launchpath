import { describe, expect, it } from 'vitest';

import { closeDefect, defectGate } from '../../domain/defects';
import { juniperDefectSeed } from '../../fixtures/juniper-defects';

describe('defects, retests, and exceptions', () => {
  it('closes the role-permission defect only after its passing retest', () => {
    const defect = juniperDefectSeed.defects[0];
    expect(
      closeDefect({
        ...defect,
        state: 'fixed-awaiting-retest',
        retests: defect.retests.slice(0, 1),
      }),
    ).toMatchObject({ ok: false });
    expect(
      closeDefect({ ...defect, state: 'fixed-awaiting-retest' }),
    ).toMatchObject({ ok: true, value: { state: 'closed' } });
  });

  it('allows closure through an approved known-issue exception', () => {
    expect(
      closeDefect({ ...juniperDefectSeed.defects[1], state: 'open' }),
    ).toMatchObject({ ok: true, value: { state: 'accepted-known-issue' } });
  });

  it('hard-blocks readiness for an open S1', () => {
    const s1 = {
      ...juniperDefectSeed.defects[0],
      state: 'open' as const,
      retests: [],
    };
    expect(defectGate([s1])).toMatchObject({
      blocked: true,
      openS1: [{ severity: 'S1' }],
    });
    expect(defectGate(juniperDefectSeed.defects)).toMatchObject({
      blocked: false,
    });
  });
});
