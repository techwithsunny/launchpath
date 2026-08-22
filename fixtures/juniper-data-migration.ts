import { deterministicId } from '../domain/determinism';
import { juniperMetricsSeed } from './juniper-metrics';

export const JUNIPER_DATA_SEED_ID = 'launchpath.public.juniper-metrics.data';
export const JUNIPER_DATA_SEED_VERSION = 1;
export const JUNIPER_DATA_SEED_CHECKSUM =
  'sha256:7995aec4dfbf51e45bce8d87d25248a8be02708421a2a43a3b697645b1d5a09a';

type FieldType =
  'boolean' | 'date' | 'decimal' | 'email' | 'reference' | 'text';

const object = (
  key: string,
  name: string,
  fields: readonly Readonly<{
    key: string;
    label: string;
    dataType: FieldType;
    required: boolean;
    referenceObjectKey?: string;
  }>[],
) => {
  const id = deterministicId<'target-object'>(
    'target-object',
    `Juniper ${key} v1`,
  );
  return {
    id,
    key,
    name,
    version: 1,
    status: 'published' as const,
    publishedAt: '2026-08-22T08:00:00.000Z',
    fields: fields.map((field, index) => ({
      id: deterministicId<'target-field'>('target-field', `${id} ${field.key}`),
      ...field,
      referenceObjectKey: field.referenceObjectKey ?? null,
      sortOrder: index + 1,
    })),
  };
};

const text = (key: string, label: string, required = true) => ({
  key,
  label,
  dataType: 'text' as const,
  required,
});
const reference = (key: string, label: string, referenceObjectKey: string) => ({
  key,
  label,
  dataType: 'reference' as const,
  required: true,
  referenceObjectKey,
});

export const juniperDataMigrationSeed = {
  projectId: juniperMetricsSeed.project.id,
  targetObjects: [
    object('organisation', 'Organisation', [
      text('external_id', 'External ID'),
      text('name', 'Name'),
      text('domain', 'Domain', false),
      text('country', 'Country'),
    ]),
    object('contact', 'Contact', [
      text('external_id', 'External ID'),
      text('given_name', 'Given name'),
      text('family_name', 'Family name'),
      {
        key: 'email',
        label: 'Email',
        dataType: 'email' as const,
        required: true,
      },
      reference('organisation_id', 'Organisation', 'organisation'),
    ]),
    object('deal', 'Deal', [
      text('external_id', 'External ID'),
      text('name', 'Name'),
      reference('organisation_id', 'Organisation', 'organisation'),
      {
        key: 'amount',
        label: 'Amount',
        dataType: 'decimal' as const,
        required: true,
      },
      {
        key: 'close_date',
        label: 'Close date',
        dataType: 'date' as const,
        required: true,
      },
    ]),
    object('location', 'Location', [
      text('external_id', 'External ID'),
      text('name', 'Name'),
      text('country', 'Country'),
      text('region', 'Region', false),
    ]),
    object('user', 'User', [
      text('external_id', 'External ID'),
      text('name', 'Name'),
      {
        key: 'email',
        label: 'Email',
        dataType: 'email' as const,
        required: true,
      },
      text('role', 'Role'),
      {
        key: 'active',
        label: 'Active',
        dataType: 'boolean' as const,
        required: true,
      },
    ]),
  ],
  files: [
    {
      objectKey: 'organisation',
      filename: 'juniper-organisations.csv',
      checksum:
        'sha256:95cf4338dd63feb36acbf0f3a0f4f5c1c72489845909d7cb0ff5d7193f47bab3',
      byteSize: 155,
      rows: 3,
      columns: 4,
      edgeCase: 'Optional blank domain on ORG-003.',
    },
    {
      objectKey: 'contact',
      filename: 'juniper-contacts.csv',
      checksum:
        'sha256:84a93622404eea773a44ddbcb08bae1e3d28ade4d1fed52a2ffcc24e0f0b2939',
      byteSize: 229,
      rows: 3,
      columns: 5,
      edgeCase: 'Valid UTF-8 diacritic in a fictional name.',
    },
    {
      objectKey: 'deal',
      filename: 'juniper-deals.csv',
      checksum:
        'sha256:6c02fde28861be3de840fd1e9c39d1375e274e95baf97cbbae759364b85e8145',
      byteSize: 225,
      rows: 3,
      columns: 5,
      edgeCase: 'Non-ISO date and non-numeric amount.',
    },
    {
      objectKey: 'location',
      filename: 'juniper-locations.csv',
      checksum:
        'sha256:285e462e72dcaa4c37328fa52800d7d19648c2287b2713abd0ea4b87c0c86dbe',
      byteSize: 138,
      rows: 3,
      columns: 4,
      edgeCase: 'Optional blank region on LOC-003.',
    },
    {
      objectKey: 'user',
      filename: 'juniper-users.csv',
      checksum:
        'sha256:80435c1765746a8d07d179f0fa899d4f241e95a0cc292633720808f2920fd1c8',
      byteSize: 245,
      rows: 3,
      columns: 5,
      edgeCase: 'Upper-case boolean token for normalisation.',
    },
  ].map((file) => {
    const sourceId = deterministicId<'data-source'>(
      'data-source',
      `Juniper ${file.filename}`,
    );
    return {
      ...file,
      sourceId,
      uploadId: deterministicId<'data-upload'>(
        'data-upload',
        `Juniper ${file.filename}`,
      ),
      storageKey: deterministicId<'stored-object'>(
        'stored-object',
        `Juniper ${file.filename}`,
      ),
      expiresAt: '2026-08-23T08:00:00.000Z',
      syntheticDataDeclared: true,
    };
  }),
} as const;

export type JuniperDataMigrationSeed = typeof juniperDataMigrationSeed;
