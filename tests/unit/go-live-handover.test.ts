import { describe, expect, it } from 'vitest';

import {
  assertHandoverVersionMatch,
  buildSafeHandoverCsv,
  projectPhaseFromGoLive,
} from '../../domain/go-live-handover';
import { juniperGoLiveRecord } from '../../fixtures/juniper-go-live-handover';
import { juniperCurrentReadiness } from '../../fixtures/juniper-readiness';

describe('go-live records and safe handover exports', () => {
  it('never infers go-live from a target date passing', () => {
    expect(projectPhaseFromGoLive('Ready for go-live', null)).toBe(
      'Ready for go-live',
    );
  });

  it('moves to live only from an explicit approved record with an actual time', () => {
    expect(
      projectPhaseFromGoLive('Ready for go-live', juniperGoLiveRecord),
    ).toBe('Live');
  });

  it('requires export readiness versions to match the stored decision', () => {
    expect(() =>
      assertHandoverVersionMatch(juniperGoLiveRecord, juniperCurrentReadiness),
    ).not.toThrow();
    expect(() =>
      assertHandoverVersionMatch(juniperGoLiveRecord, {
        id: 'different',
        policyVersion: juniperCurrentReadiness.policyVersion,
      }),
    ).toThrow(/does not match/);
  });

  it('labels fictional exports and neutralises spreadsheet formula cells', () => {
    const csv = buildSafeHandoverCsv(
      [
        {
          section: 'Risk',
          item: 'Owner',
          value: '=IMPORTXML()',
          version: 'v1',
        },
      ],
      'FICTIONAL DATA ONLY',
    );
    expect(csv).toContain('FICTIONAL DATA ONLY');
    expect(csv).toContain("'=IMPORTXML()");
  });

  it.each(['=1+1', '+1+1', '-1+1', '@SUM(A1)', '  =HYPERLINK()'])(
    'neutralises the spreadsheet formula prefix in %s',
    (value) => {
      const csv = buildSafeHandoverCsv(
        [
          {
            section: 'Synthetic',
            item: 'Formula probe',
            value,
            version: 'v1',
          },
        ],
        'FICTIONAL DATA ONLY',
      );
      expect(csv).toContain(`'${value}`);
    },
  );
});
