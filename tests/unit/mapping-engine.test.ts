import { describe, expect, it } from 'vitest';

import {
  previewMapping,
  transformRow,
  validateMappingSet,
} from '../../domain/mapping-engine';
import { juniperMappingSeed } from '../../fixtures/juniper-mappings';

describe('versioned mapping engine', () => {
  it('produces the same output for the same input and mapping version', () => {
    const mapping = juniperMappingSeed.mappingSets[0];
    const first = transformRow(mapping, juniperMappingSeed.preview.input);
    const second = transformRow(mapping, juniperMappingSeed.preview.input);
    expect(first).toEqual(second);
    expect(first).toEqual({
      ok: true,
      value: juniperMappingSeed.preview.output,
    });
  });

  it('supports every bounded deterministic transform', () => {
    const rows = [
      { a: ' Ada ', b: 'LOVELACE', date: '10/12/1815', role: 'A', code: 'GB' },
    ];
    const result = previewMapping(
      {
        id: 'all-rules',
        version: 1,
        objectKey: 'person',
        mappings: [
          { target: 'copy', rules: [{ kind: 'copy', source: 'a' }] },
          { target: 'rename', rules: [{ kind: 'rename', source: 'b' }] },
          { target: 'fixed', rules: [{ kind: 'fixed', value: 'synthetic' }] },
          {
            target: 'date',
            rules: [{ kind: 'date', source: 'date', input: 'DD/MM/YYYY' }],
          },
          {
            target: 'enum',
            rules: [{ kind: 'enum', source: 'role', values: { A: 'Admin' } }],
          },
          {
            target: 'concat',
            rules: [
              { kind: 'concatenate', sources: ['a', 'b'], separator: '|' },
            ],
          },
          {
            target: 'split',
            rules: [{ kind: 'split', source: 'b', separator: 'E', index: 1 }],
          },
          { target: 'trim', rules: [{ kind: 'trim', source: 'a' }] },
          {
            target: 'case',
            rules: [{ kind: 'case', source: 'b', mode: 'lower' }],
          },
          {
            target: 'lookup',
            rules: [
              {
                kind: 'lookup',
                source: 'code',
                syntheticReference: true,
                table: { GB: 'United Kingdom' },
              },
            ],
          },
        ],
      },
      rows,
      1,
    );
    expect(result).toMatchObject({
      ok: true,
      value: [{ date: '1815-12-10', enum: 'Admin', lookup: 'United Kingdom' }],
    });
  });

  it('rejects invalid composition before a run starts', () => {
    expect(
      validateMappingSet({
        id: 'invalid',
        version: 1,
        objectKey: 'person',
        mappings: [
          {
            target: 'name',
            rules: [
              { kind: 'trim', source: 'name' },
              { kind: 'case', source: 'name', mode: 'title' },
            ],
          },
        ],
      }),
    ).toMatchObject({ ok: false, error: { code: 'invariant-violation' } });
  });

  it('fails invalid dates, missing sources, lookups, and oversized previews explicitly', () => {
    const deal = juniperMappingSeed.mappingSets[2];
    expect(transformRow(deal, { deal_id: 'D-1' })).toMatchObject({ ok: false });
    expect(
      transformRow(deal, {
        deal_id: 'D-1',
        deal_name: 'Renewal',
        region: 'EU',
        organisation_id: 'ORG-1',
        amount: '10',
        close_date: '32/01/2026',
      }),
    ).toMatchObject({ ok: false });
    expect(previewMapping(deal, [], 101)).toMatchObject({ ok: false });
  });

  it('uses only owned enum and lookup entries for prototype-shaped keys', () => {
    const keys = ['toString', 'constructor', '__proto__'];
    const explicitValues = Object.assign(
      Object.create(null) as Record<string, string>,
      Object.fromEntries(keys.map((key) => [key, `enum:${key}`])),
    );
    const explicitTable = Object.assign(
      Object.create(null) as Record<string, string>,
      Object.fromEntries(keys.map((key) => [key, `lookup:${key}`])),
    );
    for (const key of keys) {
      expect(
        transformRow(
          {
            id: 'prototype-safe',
            version: 1,
            objectKey: 'organisation',
            mappings: [
              {
                target: 'enum_value',
                rules: [
                  {
                    kind: 'enum',
                    source: 'source_value',
                    values: explicitValues,
                  },
                ],
              },
              {
                target: 'lookup_value',
                rules: [
                  {
                    kind: 'lookup',
                    source: 'source_value',
                    syntheticReference: true,
                    table: explicitTable,
                  },
                ],
              },
            ],
          },
          { source_value: key },
        ),
      ).toEqual({
        ok: true,
        value: {
          enum_value: `enum:${key}`,
          lookup_value: `lookup:${key}`,
        },
      });
    }
    expect(
      transformRow(
        {
          id: 'prototype-inherited',
          version: 1,
          objectKey: 'organisation',
          mappings: [
            {
              target: 'enum_value',
              rules: [
                {
                  kind: 'enum',
                  source: 'source_value',
                  values: { A: 'Alpha' },
                },
              ],
            },
          ],
        },
        { source_value: 'toString' },
      ),
    ).toMatchObject({ ok: false, error: { code: 'missing-evidence' } });
  });
});
