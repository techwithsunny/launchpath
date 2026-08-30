import { describe, expect, it } from 'vitest';

import {
  DEFAULT_PRIVATE_VALIDATION_LIMITS,
  PRIVATE_VALIDATOR_VERSION,
  buildPrivateValidationRules,
  evaluatePrivatePreviewDecision,
  parseIntentionalSkipInput,
  runPrivateValidation,
  validationEvidenceIsBalanced,
  validationEvidenceIsInternallyConsistent,
  type ValidationEvidencePins,
} from '../../domain/private-validation';
import type {
  TargetFieldDefinition,
  VersionedRule,
} from '../../domain/versioned-mapping';

const fields = [
  {
    key: 'external_id',
    label: 'External ID',
    dataType: 'text',
    required: true,
    referenceObjectKey: null,
    validationPolicy: {
      version: 1,
      unique: true,
      relationshipRequiredField: null,
      notEqualField: null,
    },
  },
  {
    key: 'amount',
    label: 'Amount',
    dataType: 'decimal',
    required: true,
    referenceObjectKey: null,
  },
  {
    key: 'start_date',
    label: 'Start date',
    dataType: 'date',
    required: false,
    referenceObjectKey: null,
  },
  {
    key: 'email',
    label: 'Email',
    dataType: 'email',
    required: false,
    referenceObjectKey: null,
  },
  {
    key: 'stage',
    label: 'Stage',
    dataType: 'text',
    required: false,
    referenceObjectKey: null,
  },
  {
    key: 'organisation_id',
    label: 'Organisation',
    dataType: 'reference',
    required: false,
    referenceObjectKey: 'organisation',
  },
  {
    key: 'owner_id',
    label: 'Owner',
    dataType: 'text',
    required: false,
    referenceObjectKey: null,
    validationPolicy: {
      version: 1,
      unique: false,
      relationshipRequiredField: 'organisation_id',
      notEqualField: null,
    },
  },
  {
    key: 'reviewer_id',
    label: 'Reviewer',
    dataType: 'text',
    required: false,
    referenceObjectKey: null,
    validationPolicy: {
      version: 1,
      unique: false,
      relationshipRequiredField: null,
      notEqualField: 'owner_id',
    },
  },
] as const satisfies readonly TargetFieldDefinition[];

const mappingRules = [
  ['external_id', { kind: 'copy', source: 'source_id' }],
  ['amount', { kind: 'copy', source: 'source_amount' }],
  ['start_date', { kind: 'copy', source: 'source_date' }],
  ['email', { kind: 'copy', source: 'source_email' }],
  [
    'stage',
    {
      kind: 'enum',
      source: 'source_stage',
      values: { Q: 'Qualified', C: 'Committed' },
    },
  ],
  [
    'organisation_id',
    {
      kind: 'lookup',
      source: 'source_org',
      syntheticReference: true,
      table: { atlas: 'ORG-SYNTH-001', beacon: 'ORG-SYNTH-002' },
    },
  ],
  ['owner_id', { kind: 'copy', source: 'source_owner' }],
  ['reviewer_id', { kind: 'copy', source: 'source_reviewer' }],
] satisfies readonly (readonly [string, VersionedRule['rule']])[];

const versionedRules: readonly VersionedRule[] = mappingRules.map(
  ([targetFieldKey, rule], index) => ({
    id: `mapping-rule-${index + 1}`,
    targetFieldKey,
    version: 4,
    rule,
  }),
);

const pins: ValidationEvidencePins = {
  uploadId: 'upload-synthetic-validation',
  uploadChecksum: `sha256:${'a'.repeat(64)}`,
  uploadVersion: 2,
  targetSchemaId: 'schema-synthetic-v1',
  targetSchemaVersion: 1,
  targetSchemaRecordVersion: 3,
  mappingSetId: 'mapping-synthetic-v1',
  mappingVersion: 1,
  mappingRecordVersion: 4,
  transformPolicyVersion: 1,
  validationPolicyVersion: 1,
  validatorVersion: PRIVATE_VALIDATOR_VERSION,
  limits: DEFAULT_PRIVATE_VALIDATION_LIMITS,
};

const rows = [
  {
    source_id: 'DEAL-SYNTH-001',
    source_amount: '125.50',
    source_date: '2026-09-15',
    source_email: 'owner@synthetic.example',
    source_stage: 'Q',
    source_org: 'atlas',
    source_owner: 'USER-SYNTH-001',
    source_reviewer: 'USER-SYNTH-002',
  },
  {
    source_id: 'DEAL-SYNTH-002',
    source_amount: 'not-decimal',
    source_date: '2026-09-31',
    source_email: '=unsafe-formula',
    source_stage: 'C',
    source_org: 'beacon',
    source_owner: 'USER-SYNTH-003',
    source_reviewer: 'USER-SYNTH-003',
  },
  {
    source_id: 'DEAL-SYNTH-003',
    source_amount: '50',
    source_date: '2026-10-01',
    source_email: 'skip@synthetic.example',
    source_stage: 'Q',
    source_org: 'atlas',
    source_owner: 'USER-SYNTH-004',
    source_reviewer: 'USER-SYNTH-005',
  },
] as const;

describe('private immutable validation', () => {
  it('derives only validators supported by explicit schema and mapping policy', () => {
    const categories = new Set(
      buildPrivateValidationRules({ fields, mappingRules: versionedRules }).map(
        (rule) => rule.kind,
      ),
    );
    expect(categories).toEqual(
      new Set([
        'required',
        'type',
        'format',
        'enum',
        'uniqueness',
        'reference',
        'relationship',
        'business-rule',
      ]),
    );
  });

  it('emits real redacted evidence for every explicit validator category', () => {
    const categoryFields = [
      {
        key: 'required_value',
        label: 'Required',
        dataType: 'text',
        required: true,
        referenceObjectKey: null,
      },
      {
        key: 'amount',
        label: 'Amount',
        dataType: 'decimal',
        required: false,
        referenceObjectKey: null,
      },
      {
        key: 'email',
        label: 'Email',
        dataType: 'email',
        required: false,
        referenceObjectKey: null,
      },
      {
        key: 'stage',
        label: 'Stage',
        dataType: 'text',
        required: false,
        referenceObjectKey: null,
      },
      {
        key: 'unique_value',
        label: 'Unique',
        dataType: 'text',
        required: false,
        referenceObjectKey: null,
        validationPolicy: {
          version: 1,
          unique: true,
          relationshipRequiredField: null,
          notEqualField: null,
        },
      },
      {
        key: 'organisation_id',
        label: 'Organisation',
        dataType: 'reference',
        required: false,
        referenceObjectKey: 'organisation',
      },
      {
        key: 'child',
        label: 'Child',
        dataType: 'text',
        required: false,
        referenceObjectKey: null,
        validationPolicy: {
          version: 1,
          unique: false,
          relationshipRequiredField: 'parent',
          notEqualField: null,
        },
      },
      {
        key: 'parent',
        label: 'Parent',
        dataType: 'text',
        required: false,
        referenceObjectKey: null,
      },
      {
        key: 'reviewer',
        label: 'Reviewer',
        dataType: 'text',
        required: false,
        referenceObjectKey: null,
        validationPolicy: {
          version: 1,
          unique: false,
          relationshipRequiredField: null,
          notEqualField: 'owner',
        },
      },
      {
        key: 'owner',
        label: 'Owner',
        dataType: 'text',
        required: false,
        referenceObjectKey: null,
      },
    ] as const satisfies readonly TargetFieldDefinition[];
    const categoryMappings = [
      ['required_value', { kind: 'copy', source: 'required' }],
      ['amount', { kind: 'copy', source: 'amount' }],
      ['email', { kind: 'copy', source: 'email' }],
      ['stage', { kind: 'enum', source: 'stage', values: { Q: 'Qualified' } }],
      ['unique_value', { kind: 'copy', source: 'unique' }],
      [
        'organisation_id',
        {
          kind: 'lookup',
          source: 'organisation',
          syntheticReference: true,
          table: { atlas: 'ORG-SYNTH-001' },
        },
      ],
      ['child', { kind: 'copy', source: 'child' }],
      ['parent', { kind: 'copy', source: 'parent' }],
      ['reviewer', { kind: 'copy', source: 'reviewer' }],
      ['owner', { kind: 'copy', source: 'owner' }],
    ] satisfies readonly (readonly [string, VersionedRule['rule']])[];
    const result = runPrivateValidation({
      pins,
      objectKey: 'deal',
      fields: categoryFields,
      mappingRules: categoryMappings.map(([targetFieldKey, rule], index) => ({
        id: `category-${index}`,
        targetFieldKey,
        version: 1,
        rule,
      })),
      sourceRows: [
        {
          required: '',
          amount: 'bad-decimal',
          email: 'bad-email',
          stage: 'unknown-stage',
          unique: 'duplicate',
          organisation: 'unknown-organisation',
          child: 'child-present',
          parent: '',
          reviewer: 'same-user',
          owner: 'same-user',
        },
        {
          required: 'present',
          amount: '10',
          email: 'valid@synthetic.example',
          stage: 'Q',
          unique: 'duplicate',
          organisation: 'atlas',
          child: '',
          parent: '',
          reviewer: 'reviewer',
          owner: 'owner',
        },
      ],
    });
    if (!result.ok) throw new Error('Expected bounded validation evidence.');
    const kindsByRule = new Map(
      result.value.rules.map((rule) => [rule.id, rule.kind]),
    );
    expect(
      new Set(
        result.value.issues.map((issue) => kindsByRule.get(issue.ruleId)),
      ),
    ).toEqual(
      new Set([
        'required',
        'type',
        'format',
        'enum',
        'uniqueness',
        'reference',
        'relationship',
        'business-rule',
      ]),
    );
    expect(JSON.stringify(result.value)).not.toContain('unknown-stage');
    expect(JSON.stringify(result.value)).not.toContain('bad-decimal');
    expect(result.value.reconciliation.rejectedRows).toBe(2);
  });

  it('reproduces immutable evidence and keeps annotations outside the partition', () => {
    const input = {
      pins,
      objectKey: 'deal',
      fields,
      mappingRules: versionedRules,
      sourceRows: rows,
      intentionallySkipped: [
        { rowNumber: 3, reason: 'Synthetic footer scenario is out of scope.' },
      ],
    } as const;
    const first = runPrivateValidation(input);
    expect(first).toEqual(runPrivateValidation(input));
    expect(first).toMatchObject({
      ok: true,
      value: {
        reconciliation: {
          inputRows: 3,
          acceptedRows: 1,
          rejectedRows: 1,
          intentionallySkippedRows: 1,
          warningRows: 0,
          blockingIssueRows: 1,
        },
      },
    });
    if (!first.ok) throw new Error('Expected deterministic evidence.');
    expect(validationEvidenceIsBalanced(first.value)).toBe(true);
    expect(first.value.issues).toContainEqual(
      expect.objectContaining({
        rowNumber: 2,
        field: 'email',
        safeValue: '[redacted]',
      }),
    );
    expect(validationEvidenceIsInternallyConsistent(first.value)).toBe(true);
    expect(JSON.stringify(first.value)).not.toContain('not-decimal');
    expect(JSON.stringify(first.value)).not.toContain('=unsafe-formula');
    expect(
      validationEvidenceIsInternallyConsistent({
        ...first.value,
        issueCounts: { ...first.value.issueCounts, error: 99 },
      }),
    ).toBe(false);
  });

  it('accepts empty optional typed and mapped fields without invented policy', () => {
    const result = runPrivateValidation({
      pins,
      objectKey: 'deal',
      fields,
      mappingRules: versionedRules,
      sourceRows: [
        {
          source_id: 'DEAL-SYNTH-EMPTY-OPTIONAL',
          source_amount: '10',
          source_date: '',
          source_email: '',
          source_stage: '',
          source_org: '',
          source_owner: '',
          source_reviewer: '',
        },
      ],
    });
    expect(result).toMatchObject({
      ok: true,
      value: {
        issues: [],
        reconciliation: { acceptedRows: 1, rejectedRows: 0 },
      },
    });
  });

  it('records a date transform failure as redacted rejected-row evidence', () => {
    const dateRules = versionedRules.map((entry) =>
      entry.targetFieldKey === 'start_date'
        ? {
            ...entry,
            rule: {
              kind: 'date' as const,
              source: 'source_date',
              input: 'YYYY-MM-DD' as const,
            },
          }
        : entry,
    );
    const result = runPrivateValidation({
      pins,
      objectKey: 'deal',
      fields,
      mappingRules: dateRules,
      sourceRows: [{ ...rows[0], source_date: '2026-09-31' }],
    });
    expect(result).toMatchObject({
      ok: true,
      value: {
        issues: [
          expect.objectContaining({
            field: 'start_date',
            safeValue: '[redacted]',
          }),
        ],
        reconciliation: { acceptedRows: 0, rejectedRows: 1 },
      },
    });
    expect(JSON.stringify(result)).not.toContain('2026-09-31');
  });

  it('fails closed when published validation policy metadata is malformed', () => {
    expect(
      runPrivateValidation({
        pins,
        objectKey: 'deal',
        fields: [
          {
            key: 'external_id',
            label: 'External ID',
            dataType: 'text',
            required: false,
            referenceObjectKey: null,
            validationPolicy: {
              version: 1,
              unique: false,
              relationshipRequiredField: 'missing_field',
              notEqualField: null,
            },
          },
        ],
        mappingRules: [versionedRules[0]!],
        sourceRows: [{ source_id: 'SYNTHETIC-001' }],
      }),
    ).toMatchObject({ ok: false });
  });

  it('rejects invalid pinned byte and column execution limits', () => {
    const base = {
      pins,
      objectKey: 'deal',
      fields,
      mappingRules: versionedRules,
      sourceRows: [rows[0]],
    } as const;
    expect(
      runPrivateValidation({
        ...base,
        pins: { ...pins, limits: { ...pins.limits, maxBytes: 0 } },
      }),
    ).toMatchObject({ ok: false });
    expect(
      runPrivateValidation({
        ...base,
        pins: { ...pins, limits: { ...pins.limits, maxColumns: 101 } },
      }),
    ).toMatchObject({ ok: false });
  });

  it('fails closed on overlapping or out-of-range intentional skips', () => {
    expect(
      runPrivateValidation({
        pins,
        objectKey: 'deal',
        fields,
        mappingRules: versionedRules,
        sourceRows: rows,
        intentionallySkipped: [
          { rowNumber: 2, reason: 'Synthetic skip reason.' },
          { rowNumber: 2, reason: 'Overlapping synthetic skip.' },
        ],
      }),
    ).toMatchObject({ ok: false });
    expect(
      parseIntentionalSkipInput('1, nope, 3', 'Synthetic footer rows.'),
    ).toMatchObject({ ok: false });
    expect(parseIntentionalSkipInput('1, 2', 'Synthetic footer rows.')).toEqual(
      {
        ok: true,
        value: [
          { rowNumber: 1, reason: 'Synthetic footer rows.' },
          { rowNumber: 2, reason: 'Synthetic footer rows.' },
        ],
      },
    );
  });

  it('marks only an exact, current, accessible and clear approval eligible', () => {
    const base = {
      outcome: 'approved' as const,
      statement: 'Approve this exact synthetic preview only.',
      evidencePins: pins,
      currentPins: pins,
      balanced: true,
      blockingIssueRows: 0,
      sourceAccessible: true,
      priorDecision: false,
    };
    expect(evaluatePrivatePreviewDecision(base)).toEqual({
      ok: true,
      value: { eligibleForSimulatedImport: true },
    });
    expect(
      evaluatePrivatePreviewDecision({
        ...base,
        currentPins: { ...pins, mappingRecordVersion: 5 },
      }),
    ).toMatchObject({ ok: false });
    expect(
      evaluatePrivatePreviewDecision({ ...base, blockingIssueRows: 1 }),
    ).toMatchObject({ ok: false });
    expect(
      evaluatePrivatePreviewDecision({ ...base, outcome: 'rejected' }),
    ).toEqual({
      ok: true,
      value: { eligibleForSimulatedImport: false },
    });
  });
});
