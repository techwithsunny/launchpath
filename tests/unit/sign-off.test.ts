import { describe, expect, it } from 'vitest';

import {
  currentSignOff,
  recordSignOff,
  requiredSignOffGate,
} from '../../domain/sign-off';
import { juniperSignOffSeed } from '../../fixtures/juniper-sign-off';

describe('explicit sign-off policy', () => {
  it('cannot infer sign-off from elapsed time or passing evidence', () => {
    expect(
      requiredSignOffGate(juniperSignOffSeed.requiredSigners, [], []),
    ).toMatchObject({ complete: false });
  });

  it('requires the configured signer role and explicit evidence', () => {
    const requirement = juniperSignOffSeed.requiredSigners[0];
    const event = juniperSignOffSeed.events[0];
    expect(
      recordSignOff({ ...event, signerRole: 'Observer' }, requirement),
    ).toMatchObject({ ok: false });
    expect(
      recordSignOff({ ...event, statement: '' }, requirement),
    ).toMatchObject({ ok: false });
    expect(recordSignOff(event, requirement)).toMatchObject({ ok: true });
  });

  it('invalidates only sign-offs affected by a later material scope change', () => {
    const customer = juniperSignOffSeed.requiredSigners[0];
    const implementation = juniperSignOffSeed.requiredSigners[1];
    expect(
      currentSignOff(
        customer,
        [juniperSignOffSeed.events[0]],
        juniperSignOffSeed.changes,
      ),
    ).toMatchObject({ current: false, reason: 'material-scope-change' });
    expect(
      currentSignOff(
        implementation,
        [juniperSignOffSeed.events[3]],
        juniperSignOffSeed.changes,
      ),
    ).toMatchObject({ current: true });
  });

  it('uses the latest explicit event for rejection, superseding, and re-signing', () => {
    const customer = juniperSignOffSeed.requiredSigners[0];
    expect(
      currentSignOff(
        customer,
        juniperSignOffSeed.events.slice(0, 2),
        juniperSignOffSeed.changes,
      ),
    ).toMatchObject({ current: false });
    expect(
      requiredSignOffGate(
        juniperSignOffSeed.requiredSigners,
        juniperSignOffSeed.events,
        juniperSignOffSeed.changes,
      ),
    ).toMatchObject({ complete: true });
  });
});
