import { deterministicId } from '../domain/determinism';
import type { MappingSet } from '../domain/mapping-engine';
import { juniperDataMigrationSeed } from './juniper-data-migration';

const mappingSet = (
  objectKey: string,
  version: number,
  mappings: MappingSet['mappings'],
): MappingSet => ({
  id: deterministicId<'mapping-set'>(
    'mapping-set',
    `Juniper ${objectKey} v${version}`,
  ),
  objectKey,
  version,
  mappings,
});

export const juniperMappingSeed = {
  projectId: juniperDataMigrationSeed.projectId,
  mappingSets: [
    mappingSet('organisation', 1, [
      { target: 'external_id', rules: [{ kind: 'copy', source: 'legacy_id' }] },
      { target: 'name', rules: [{ kind: 'trim', source: 'company_name' }] },
      {
        target: 'domain',
        rules: [{ kind: 'case', source: 'website_domain', mode: 'lower' }],
      },
      {
        target: 'country',
        rules: [
          {
            kind: 'lookup',
            source: 'country_code',
            syntheticReference: true,
            table: { GB: 'United Kingdom', IN: 'India', US: 'United States' },
          },
        ],
      },
    ]),
    mappingSet('contact', 1, [
      {
        target: 'external_id',
        rules: [{ kind: 'rename', source: 'contact_id' }],
      },
      {
        target: 'given_name',
        rules: [
          { kind: 'split', source: 'full_name', separator: ' ', index: 0 },
        ],
      },
      {
        target: 'family_name',
        rules: [
          { kind: 'split', source: 'full_name', separator: ' ', index: 1 },
        ],
      },
      {
        target: 'email',
        rules: [{ kind: 'case', source: 'email_address', mode: 'lower' }],
      },
      {
        target: 'organisation_id',
        rules: [{ kind: 'copy', source: 'organisation_id' }],
      },
    ]),
    mappingSet('deal', 1, [
      { target: 'external_id', rules: [{ kind: 'copy', source: 'deal_id' }] },
      {
        target: 'name',
        rules: [
          {
            kind: 'concatenate',
            sources: ['deal_name', 'region'],
            separator: ' — ',
          },
        ],
      },
      {
        target: 'organisation_id',
        rules: [{ kind: 'copy', source: 'organisation_id' }],
      },
      { target: 'amount', rules: [{ kind: 'copy', source: 'amount' }] },
      {
        target: 'close_date',
        rules: [{ kind: 'date', source: 'close_date', input: 'DD/MM/YYYY' }],
      },
    ]),
    mappingSet('location', 1, [
      {
        target: 'external_id',
        rules: [{ kind: 'copy', source: 'location_id' }],
      },
      {
        target: 'name',
        rules: [{ kind: 'case', source: 'location_name', mode: 'title' }],
      },
      { target: 'country', rules: [{ kind: 'copy', source: 'country' }] },
      { target: 'region', rules: [{ kind: 'fixed', value: 'EMEA' }] },
    ]),
    mappingSet('user', 1, [
      { target: 'external_id', rules: [{ kind: 'copy', source: 'user_id' }] },
      { target: 'name', rules: [{ kind: 'trim', source: 'display_name' }] },
      {
        target: 'email',
        rules: [{ kind: 'case', source: 'email', mode: 'lower' }],
      },
      {
        target: 'role',
        rules: [
          {
            kind: 'enum',
            source: 'legacy_role',
            values: { ADMIN: 'Administrator', USER: 'Standard user' },
          },
        ],
      },
      {
        target: 'active',
        rules: [{ kind: 'case', source: 'active', mode: 'lower' }],
      },
    ]),
  ],
  preview: {
    input: {
      legacy_id: 'ORG-001',
      company_name: '  Alder Works  ',
      website_domain: 'ALDER.EXAMPLE',
      country_code: 'GB',
    },
    output: {
      external_id: 'ORG-001',
      name: 'Alder Works',
      domain: 'alder.example',
      country: 'United Kingdom',
    },
  },
} as const;

export const mappingRuleLabel = (kind: string) =>
  ({
    copy: 'Direct copy',
    rename: 'Rename',
    fixed: 'Fixed value',
    date: 'Date normalisation',
    enum: 'Enum mapping',
    concatenate: 'Concatenate',
    split: 'Split',
    trim: 'Trim',
    case: 'Case normalisation',
    lookup: 'Synthetic lookup',
  })[kind] ?? kind;
