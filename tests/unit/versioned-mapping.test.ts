import { describe, expect, it } from 'vitest';

import {
  parseBoundedCsvDocument,
  parseBoundedCsvSample,
  parseMappingRule,
  normalizeTargetFieldValidationPolicy,
  previewVersionedMapping,
  validateMappingPublication,
  validateTargetSchemaDraft,
  type TargetFieldDefinition,
} from '../../domain/versioned-mapping';

const fields: readonly TargetFieldDefinition[] = [
  {
    key: 'external_id',
    label: 'External ID',
    dataType: 'text',
    required: true,
    referenceObjectKey: null,
  },
  {
    key: 'name',
    label: 'Name',
    dataType: 'text',
    required: true,
    referenceObjectKey: null,
  },
];

const checksum = `sha256:${'a'.repeat(64)}`;

describe('editable versioned mappings', () => {
  it('normalizes supported validation policy and rejects malformed JSON', () => {
    expect(
      normalizeTargetFieldValidationPolicy({
        version: 1,
        unique: true,
        relationshipRequiredField: null,
        notEqualField: 'name',
      }),
    ).toEqual({
      version: 1,
      unique: true,
      relationshipRequiredField: null,
      notEqualField: 'name',
    });
    expect(
      normalizeTargetFieldValidationPolicy({
        version: 2,
        unique: 'yes',
      }),
    ).toBeNull();
  });

  it('validates safe target schemas and fails inaccessible references', () => {
    expect(
      validateTargetSchemaDraft({
        key: 'organisation',
        name: 'Organisation import',
        fields,
        accessibleReferenceObjectKeys: [],
      }),
    ).toEqual({ ok: true, value: true });
    expect(
      validateTargetSchemaDraft({
        key: 'contact',
        name: 'Contact import',
        fields: [
          ...fields,
          {
            key: 'organisation_id',
            label: 'Organisation',
            dataType: 'reference',
            required: true,
            referenceObjectKey: 'organisation',
          },
        ],
        accessibleReferenceObjectKeys: [],
      }),
    ).toMatchObject({ ok: false, error: { code: 'missing-evidence' } });
  });

  it('parses every supported deterministic rule and rejects unsafe lookup data', () => {
    const cases = [
      ['copy', { source: 'id' }],
      ['rename', { source: 'name' }],
      ['fixed', { value: 'synthetic' }],
      ['date', { source: 'date', input: 'DD/MM/YYYY' }],
      ['enum', { source: 'tier', values: { A: 'Alpha' } }],
      ['concatenate', { sources: ['first', 'last'], separator: ' ' }],
      ['split', { source: 'code', separator: '-', index: 1 }],
      ['trim', { source: 'name' }],
      ['case', { source: 'name', mode: 'title' }],
      [
        'lookup',
        {
          source: 'region',
          syntheticReference: true,
          table: { E: 'East' },
        },
      ],
    ] as const;
    for (const [kind, configuration] of cases) {
      expect(parseMappingRule(kind, configuration)).toMatchObject({
        ok: true,
        value: { kind },
      });
    }
    expect(
      parseMappingRule('lookup', {
        source: 'region',
        table: { E: 'East' },
      }),
    ).toMatchObject({ ok: false });
    expect(
      parseMappingRule('enum', {
        source: 'tier',
        values: [
          { from: 'A', to: 'Alpha' },
          { from: 'A', to: 'Again' },
        ],
      }),
    ).toMatchObject({ ok: false });
    expect(
      parseMappingRule('lookup', {
        source: 'region',
        syntheticReference: true,
        table: [
          { from: 'E', to: 'East' },
          { from: 'W', to: 'West' },
        ],
      }),
    ).toMatchObject({
      ok: true,
      value: {
        syntheticReference: true,
        table: { E: 'East', W: 'West' },
      },
    });
  });

  it('preserves prototype-shaped enum and lookup keys as owned strings', () => {
    const pairs = ['toString', 'constructor', '__proto__'].map((from) => ({
      from,
      to: `mapped:${from}`,
    }));
    const enumRule = parseMappingRule('enum', {
      source: 'source_value',
      values: pairs,
    });
    const lookupRule = parseMappingRule('lookup', {
      source: 'source_value',
      syntheticReference: true,
      table: JSON.parse(
        '{"toString":"mapped:toString","constructor":"mapped:constructor","__proto__":"mapped:__proto__"}',
      ) as unknown,
    });
    expect(enumRule.ok).toBe(true);
    expect(lookupRule.ok).toBe(true);
    if (!enumRule.ok || !lookupRule.ok) return;
    if (enumRule.value.kind !== 'enum' || lookupRule.value.kind !== 'lookup')
      return;
    for (const key of ['toString', 'constructor', '__proto__']) {
      expect(Object.hasOwn(enumRule.value.values, key)).toBe(true);
      expect(enumRule.value.values[key]).toBe(`mapped:${key}`);
      expect(Object.hasOwn(lookupRule.value.table, key)).toBe(true);
      expect(lookupRule.value.table[key]).toBe(`mapped:${key}`);
    }
  });

  it('requires the exact accessible upload, published schema, fields, and current version', () => {
    const valid = {
      status: 'draft' as const,
      expectedVersion: 2,
      actualVersion: 2,
      uploadStatus: 'validated',
      uploadChecksum: checksum,
      pinnedUploadChecksum: checksum,
      schemaStatus: 'published' as const,
      targetFields: fields,
      rules: [
        {
          id: 'rule-id',
          targetFieldKey: 'external_id',
          version: 1,
          rule: { kind: 'copy' as const, source: 'source_id' },
        },
        {
          id: 'rule-name',
          targetFieldKey: 'name',
          version: 1,
          rule: { kind: 'trim' as const, source: 'company_name' },
        },
      ],
      sourceFields: ['source_id', 'company_name'],
      accessibleReferenceObjectKeys: [],
    };
    expect(validateMappingPublication(valid)).toEqual({
      ok: true,
      value: true,
    });
    expect(
      validateMappingPublication({ ...valid, actualVersion: 3 }),
    ).toMatchObject({ ok: false, error: { code: 'version-conflict' } });
    expect(
      validateMappingPublication({
        ...valid,
        uploadChecksum: `sha256:${'b'.repeat(64)}`,
      }),
    ).toMatchObject({ ok: false, error: { code: 'missing-evidence' } });
    expect(
      validateMappingPublication({ ...valid, sourceFields: ['source_id'] }),
    ).toMatchObject({ ok: false, error: { code: 'missing-evidence' } });
  });

  it('returns reproducible bounded previews with source and rule lineage', () => {
    const input = {
      mappingSetId: 'map-1',
      objectKey: 'organisation',
      pins: {
        uploadChecksum: checksum,
        targetSchemaVersion: 2,
        mappingVersion: 3,
        mappingRecordVersion: 4,
        transformPolicyVersion: 1 as const,
      },
      rules: [
        {
          id: 'rule-name',
          targetFieldKey: 'name',
          version: 3,
          rule: { kind: 'trim' as const, source: 'company_name' },
        },
      ],
      rows: [{ company_name: '  Northwind Test Labs  ' }],
    };
    const first = previewVersionedMapping(input);
    const second = previewVersionedMapping(input);
    expect(first).toEqual(second);
    expect(first).toMatchObject({
      ok: true,
      value: {
        pins: input.pins,
        rows: [
          {
            transformed: { name: 'Northwind Test Labs' },
            fields: [
              {
                sourceFields: ['company_name'],
                ruleKind: 'trim',
                ruleVersion: 3,
              },
            ],
          },
        ],
      },
    });

    const afterRuleEdit = previewVersionedMapping({
      ...input,
      pins: { ...input.pins, mappingRecordVersion: 5 },
      rules: input.rules.map((entry) => ({ ...entry, version: 5 })),
    });
    expect(afterRuleEdit).not.toEqual(first);
    expect(afterRuleEdit).toMatchObject({
      ok: true,
      value: {
        pins: { mappingRecordVersion: 5 },
        rows: [{ fields: [{ ruleVersion: 5 }] }],
      },
    });
  });

  it('parses only the bounded CSV sample including quoted cells', () => {
    const result = parseBoundedCsvSample(
      new TextEncoder().encode(
        'source_id,company_name\nSYN-1,"Northwind, Test Labs"\nSYN-2,Juniper Test Works\n',
      ),
      1,
    );
    expect(result).toEqual({
      ok: true,
      value: {
        fields: ['source_id', 'company_name'],
        rows: [{ source_id: 'SYN-1', company_name: 'Northwind, Test Labs' }],
      },
    });
  });

  it('reparses the complete CSV within exact execution bounds', () => {
    const bytes = new TextEncoder().encode(
      'source_id,company_name\nSYN-1,"Northwind, Test Labs"\nSYN-2,Juniper Test Works\n',
    );
    expect(
      parseBoundedCsvDocument(bytes, {
        maxRows: 2,
        maxColumns: 2,
        maxCellCharacters: 100,
      }),
    ).toMatchObject({ ok: true, value: { rowCount: 2 } });
    expect(
      parseBoundedCsvDocument(bytes, {
        maxRows: 1,
        maxColumns: 2,
        maxCellCharacters: 100,
      }),
    ).toMatchObject({ ok: false });
  });
});
