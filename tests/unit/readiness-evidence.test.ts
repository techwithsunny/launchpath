import { describe, expect, it } from 'vitest';

import {
  allowedStatementKinds,
  currentMappings,
  deriveReadinessEvidence,
  type ReadinessFacts,
} from '../../domain/readiness-evidence';
import { calculateReadiness } from '../../domain/readiness-policy';

const empty: ReadinessFacts = {
  projectId: 'fictional-project',
  today: '2026-10-01',
  requirements: [],
  publishedScopeVersion: null,
  decisions: [],
  dataRecordCount: 0,
  mappings: [],
  integrations: [],
  uatCases: [],
  defects: [],
  signOff: { required: 0, missing: 0 },
  trainingAssetCount: 0,
  trainingSessions: [],
  adoptionMetricCount: 0,
  milestones: [],
  tasks: [],
  risks: [],
  statements: [],
};
const statement = (checkId: string, kind: 'attested' | 'not-applicable') => ({
  checkId,
  kind,
  statement: 'Reviewed by the fictional lead.',
  auditEventId: 'fictional-audit-event',
});
const stateOf = (facts: ReadinessFacts, checkId: string) =>
  deriveReadinessEvidence(facts).inputs.find(
    (input) => input.checkId === checkId,
  )?.state;

describe('readiness evidence', () => {
  it('gives an empty project nothing', () => {
    const evidence = deriveReadinessEvidence(empty);
    expect(evidence.inputs).toHaveLength(19);
    expect(evidence.inputs.every(({ state }) => state === 'missing')).toBe(
      true,
    );
    expect(evidence.activeGateIds).toEqual([
      'failed-reconciliation-or-unapproved-preview',
      'missing-required-sign-off',
    ]);
    expect(
      calculateReadiness({ id: 'one', calculatedAt: 'now', ...evidence }),
    ).toMatchObject({ ok: true, value: { finalScore: 0, label: 'not-ready' } });
  });

  it('ignores an exclusion once the check has records behind it', () => {
    const statements = [
      statement('reconciliation-balanced', 'not-applicable'),
      statement('preview-approved', 'not-applicable'),
      statement('critical-contract-tests', 'not-applicable'),
    ];
    const excluded = { ...empty, statements };
    expect(stateOf(excluded, 'reconciliation-balanced')).toBe('not-applicable');
    expect(deriveReadinessEvidence(excluded).activeGateIds).not.toContain(
      'failed-reconciliation-or-unapproved-preview',
    );
    const withRecords: ReadinessFacts = {
      ...excluded,
      dataRecordCount: 1,
      mappings: [{ balanced: false, approved: false }],
      integrations: [{ critical: true, ready: false, retryProven: false }],
    };
    expect(stateOf(withRecords, 'reconciliation-balanced')).toBe('blocked');
    expect(stateOf(withRecords, 'critical-contract-tests')).toBe('blocked');
    expect(deriveReadinessEvidence(withRecords).activeGateIds).toEqual(
      expect.arrayContaining([
        'failed-reconciliation-or-unapproved-preview',
        'critical-integration-without-passing-contract-tests',
      ]),
    );
  });

  it('never lets a statement stand in for signatures, risks, or testing', () => {
    for (const checkId of [
      'required-sign-offs-current',
      'critical-risks-owned',
      'uat-coverage-reconciled',
      'confirmed-requirements',
      'unknown-check',
    ]) {
      expect(allowedStatementKinds(empty, checkId)).toEqual([]);
      if (checkId !== 'unknown-check')
        for (const kind of ['attested', 'not-applicable'] as const)
          expect(
            stateOf(
              { ...empty, statements: [statement(checkId, kind)] },
              checkId,
            ),
          ).toBe('missing');
    }
    expect(allowedStatementKinds(empty, 'legacy-archive-export')).toEqual([
      'attested',
      'not-applicable',
    ]);
  });

  it('needs every requirement covered and every case passed', () => {
    const facts: ReadinessFacts = {
      ...empty,
      requirements: [
        { id: 'one', confirmed: true },
        { id: 'two', confirmed: true },
      ],
      uatCases: [{ requirementIds: ['one'], outcome: 'passed' }],
    };
    const check = 'uat-coverage-reconciled';
    expect(stateOf(facts, check)).toBe('missing');
    const second = (outcome: string): ReadinessFacts => ({
      ...facts,
      uatCases: [...facts.uatCases, { requirementIds: ['two'], outcome }],
    });
    expect(stateOf(second('skipped'), check)).toBe('missing');
    expect(stateOf(second('failed'), check)).toBe('blocked');
    expect(stateOf(second('passed'), check)).toBe('satisfied');
  });

  it('keeps the S1 gate shut until the defect is closed', () => {
    const gates = (state: string) =>
      deriveReadinessEvidence({
        ...empty,
        defects: [{ severity: 'S1', state }],
      }).activeGateIds;
    expect(gates('open')).toContain('open-s1-defect');
    expect(gates('fixed-awaiting-retest')).toContain('open-s1-defect');
    expect(gates('accepted-known-issue')).toContain('open-s1-defect');
    expect(gates('closed')).not.toContain('open-s1-defect');
  });

  it('does not round training completion up to the target', () => {
    const facts = (completionCount: number): ReadinessFacts => ({
      ...empty,
      trainingAssetCount: 1,
      trainingSessions: [
        {
          id: 'fictional-session',
          cohortId: 'fictional-cohort',
          assetIds: [],
          scheduledDate: '2026-09-01',
          facilitator: 'Fictional lead',
          inviteCount: 200,
          attendanceCount: 200,
          completionCount,
          feedbackAverage: 4,
        },
      ],
    });
    expect(stateOf(facts(159), 'training-completion-target')).toBe('missing');
    expect(stateOf(facts(160), 'training-completion-target')).toBe('satisfied');
  });

  it('drops an unfinished mapping only when a newer one replaces it', () => {
    const mapping = (
      id: string,
      day: number,
      overrides: Partial<{
        targetObjectId: string;
        uploadStatus: string;
        approved: boolean;
      }> = {},
    ) => ({
      id,
      targetObjectId: 'accounts',
      uploadStatus: 'deleted',
      approved: false,
      publishedAt: new Date(Date.UTC(2026, 8, day)),
      ...overrides,
    });
    const kept = (...rows: ReturnType<typeof mapping>[]) =>
      currentMappings(rows).map(({ id }) => id);
    const newer = mapping('newer', 2, { approved: true });
    expect(kept(mapping('old', 1), newer)).toEqual(['newer']);
    expect(kept(mapping('old', 1))).toEqual(['old']);
    expect(
      kept(mapping('invoices', 1, { targetObjectId: 'invoices' }), newer),
    ).toEqual(['invoices', 'newer']);
    expect(
      kept(mapping('open', 1, { uploadStatus: 'validated' }), newer),
    ).toEqual(['open', 'newer']);
  });
});
