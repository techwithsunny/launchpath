import { failure, success, type DomainResult } from './errors';
import {
  transformRow,
  type MappingRow,
  type MappingRule,
  type MappingSet,
} from './mapping-engine';

export const targetObjectKeys = [
  'organisation',
  'contact',
  'deal',
  'location',
  'user',
] as const;

export type TargetObjectKey = (typeof targetObjectKeys)[number];
export type TargetFieldType =
  'boolean' | 'date' | 'decimal' | 'email' | 'reference' | 'text';

export type TargetFieldDefinition = Readonly<{
  key: string;
  label: string;
  dataType: TargetFieldType;
  required: boolean;
  referenceObjectKey: TargetObjectKey | null;
}>;

export type VersionedRule = Readonly<{
  id: string;
  targetFieldKey: string;
  version: number;
  rule: MappingRule;
}>;

export type MappingVersionPins = Readonly<{
  uploadChecksum: string;
  targetSchemaVersion: number;
  mappingVersion: number;
  mappingRecordVersion: number;
  transformPolicyVersion: 1;
}>;

export type MappingPreviewField = Readonly<{
  targetField: string;
  sourceFields: readonly string[];
  ruleId: string;
  ruleKind: MappingRule['kind'];
  ruleVersion: number;
  value: string;
}>;

export type MappingPreviewRow = Readonly<{
  source: MappingRow;
  transformed: MappingRow;
  fields: readonly MappingPreviewField[];
}>;

export type VersionedMappingPreview = Readonly<{
  pins: MappingVersionPins;
  rows: readonly MappingPreviewRow[];
}>;

export type CsvSample = Readonly<{
  fields: readonly string[];
  rows: readonly MappingRow[];
}>;

const keyPattern = /^[a-z][a-z0-9_]{0,79}$/u;
const sha256Pattern = /^sha256:[0-9a-f]{64}$/u;

function nonEmptyString(value: unknown, maximum = 10_000): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.length <= maximum
  );
}

function normalizedStringRecord(
  value: unknown,
  maximumEntries = 100,
): Readonly<Record<string, string>> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return null;
  const entries = Object.entries(value);
  if (
    entries.length < 1 ||
    entries.length > maximumEntries ||
    !entries.every(
      ([key, entry]) =>
        nonEmptyString(key, 200) && nonEmptyString(entry, 10_000),
    )
  )
    return null;
  return Object.assign(Object.create(null) as Record<string, string>, value);
}

function stringPairs(value: unknown): Readonly<Record<string, string>> | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 100)
    return null;
  const result = Object.create(null) as Record<string, string>;
  for (const pair of value) {
    if (
      typeof pair !== 'object' ||
      pair === null ||
      Array.isArray(pair) ||
      !Object.hasOwn(pair, 'from') ||
      !Object.hasOwn(pair, 'to') ||
      !nonEmptyString(pair.from, 200) ||
      !nonEmptyString(pair.to, 10_000) ||
      Object.hasOwn(result, pair.from)
    )
      return null;
    result[pair.from] = pair.to;
  }
  return result;
}

export function validateTargetSchemaDraft(
  input: Readonly<{
    key: string;
    name: string;
    fields: readonly TargetFieldDefinition[];
    accessibleReferenceObjectKeys: readonly string[];
  }>,
): DomainResult<true> {
  if (!targetObjectKeys.includes(input.key as TargetObjectKey))
    return failure(
      'invariant-violation',
      'Target object must be Organisation, Contact, Deal, Location, or User.',
    );
  if (!nonEmptyString(input.name, 160))
    return failure('invariant-violation', 'Target schema name is required.');
  if (input.fields.length < 1 || input.fields.length > 100)
    return failure(
      'invariant-violation',
      'A target schema needs between 1 and 100 fields.',
    );
  const keys = new Set<string>();
  for (const field of input.fields) {
    if (!keyPattern.test(field.key) || !nonEmptyString(field.label, 160))
      return failure(
        'invariant-violation',
        'Every target field needs a safe key and label.',
      );
    if (keys.has(field.key))
      return failure(
        'invariant-violation',
        `Target field "${field.key}" is duplicated.`,
      );
    keys.add(field.key);
    if (
      field.dataType === 'reference' &&
      (field.referenceObjectKey === null ||
        !input.accessibleReferenceObjectKeys.includes(field.referenceObjectKey))
    )
      return failure(
        'missing-evidence',
        `Reference target "${field.referenceObjectKey ?? 'missing'}" is not accessible in this project.`,
      );
    if (field.dataType !== 'reference' && field.referenceObjectKey !== null)
      return failure(
        'invariant-violation',
        `Only reference fields may name a reference target.`,
      );
  }
  return success(true);
}

export function parseMappingRule(
  kind: MappingRule['kind'],
  configuration: unknown,
): DomainResult<MappingRule> {
  if (
    typeof configuration !== 'object' ||
    configuration === null ||
    Array.isArray(configuration)
  )
    return failure(
      'invariant-violation',
      'Rule configuration must be an object.',
    );
  const config = configuration as Readonly<Record<string, unknown>>;
  if (kind === 'fixed') {
    return typeof config.value === 'string' && config.value.length <= 10_000
      ? success({ kind, value: config.value })
      : failure('invariant-violation', 'Fixed value is invalid.');
  }
  if (kind === 'concatenate') {
    const sources = config.sources;
    return Array.isArray(sources) &&
      sources.length >= 2 &&
      sources.length <= 10 &&
      sources.every((value) => nonEmptyString(value, 100)) &&
      typeof config.separator === 'string' &&
      config.separator.length <= 8
      ? success({ kind, sources, separator: config.separator })
      : failure(
          'invariant-violation',
          'Concatenate needs 2–10 source fields and a short separator.',
        );
  }
  if (!nonEmptyString(config.source, 100))
    return failure('invariant-violation', 'Rule source field is required.');
  const source = config.source;
  if (kind === 'copy' || kind === 'rename' || kind === 'trim')
    return success({ kind, source });
  if (kind === 'date')
    return ['DD/MM/YYYY', 'YYYY-MM-DD'].includes(String(config.input))
      ? success({
          kind,
          source,
          input: config.input as 'DD/MM/YYYY' | 'YYYY-MM-DD',
        })
      : failure('invariant-violation', 'Date input format is unsupported.');
  if (kind === 'enum') {
    const values =
      normalizedStringRecord(config.values) ?? stringPairs(config.values);
    return values
      ? success({ kind, source, values })
      : failure('invariant-violation', 'Enum values are invalid or empty.');
  }
  if (kind === 'split')
    return nonEmptyString(config.separator, 8) &&
      Number.isSafeInteger(config.index) &&
      Number(config.index) >= 0 &&
      Number(config.index) <= 100
      ? success({
          kind,
          source,
          separator: config.separator,
          index: Number(config.index),
        })
      : failure(
          'invariant-violation',
          'Split needs a separator and bounded non-negative index.',
        );
  if (kind === 'case')
    return ['lower', 'upper', 'title'].includes(String(config.mode))
      ? success({
          kind,
          source,
          mode: config.mode as 'lower' | 'upper' | 'title',
        })
      : failure('invariant-violation', 'Case mode is unsupported.');
  const table =
    normalizedStringRecord(config.table) ?? stringPairs(config.table);
  return config.syntheticReference === true && table !== null
    ? success({ kind, source, syntheticReference: true, table })
    : failure(
        'invariant-violation',
        'Lookup rules require an explicitly synthetic bounded reference table.',
      );
}

function sourcesForRule(rule: MappingRule): readonly string[] {
  if (rule.kind === 'fixed') return [];
  if (rule.kind === 'concatenate') return rule.sources;
  return [rule.source];
}

export function validateMappingPublication(
  input: Readonly<{
    status: 'draft' | 'published' | 'superseded';
    expectedVersion: number;
    actualVersion: number;
    uploadStatus: string;
    uploadChecksum: string | null;
    pinnedUploadChecksum: string | null;
    schemaStatus: 'draft' | 'published' | 'superseded';
    targetFields: readonly TargetFieldDefinition[];
    rules: readonly VersionedRule[];
    sourceFields: readonly string[];
    accessibleReferenceObjectKeys: readonly string[];
  }>,
): DomainResult<true> {
  if (input.status !== 'draft')
    return failure(
      'invalid-transition',
      'Only a draft mapping can be published.',
    );
  if (input.expectedVersion !== input.actualVersion)
    return failure(
      'version-conflict',
      'The mapping changed. Refresh and retry.',
    );
  if (
    input.uploadStatus !== 'validated' ||
    input.uploadChecksum === null ||
    !sha256Pattern.test(input.uploadChecksum) ||
    input.uploadChecksum !== input.pinnedUploadChecksum
  )
    return failure(
      'missing-evidence',
      'The exact validated upload checksum is not accessible.',
    );
  if (input.schemaStatus !== 'published')
    return failure(
      'missing-evidence',
      'A mapping must target an immutable published schema version.',
    );
  const schema = validateTargetSchemaDraft({
    key: 'organisation',
    name: 'Published schema',
    fields: input.targetFields,
    accessibleReferenceObjectKeys: input.accessibleReferenceObjectKeys,
  });
  if (!schema.ok) return schema;
  if (input.rules.length === 0)
    return failure(
      'missing-evidence',
      'At least one mapping rule is required.',
    );
  const targetKeys = new Set(input.targetFields.map((field) => field.key));
  const mapped = new Set<string>();
  const sourceKeys = new Set(input.sourceFields);
  for (const rule of input.rules) {
    if (!targetKeys.has(rule.targetFieldKey))
      return failure(
        'missing-evidence',
        `Target field "${rule.targetFieldKey}" is not in the pinned schema.`,
      );
    if (mapped.has(rule.targetFieldKey))
      return failure(
        'invariant-violation',
        `Target field "${rule.targetFieldKey}" has conflicting rules.`,
      );
    mapped.add(rule.targetFieldKey);
    const missingSource = sourcesForRule(rule.rule).find(
      (source) => !sourceKeys.has(source),
    );
    if (missingSource !== undefined)
      return failure(
        'missing-evidence',
        `Source field "${missingSource}" is not in the pinned upload.`,
      );
  }
  const requiredUnmapped = input.targetFields.find(
    (field) => field.required && !mapped.has(field.key),
  );
  if (requiredUnmapped !== undefined)
    return failure(
      'missing-evidence',
      `Required target field "${requiredUnmapped.key}" is not mapped.`,
    );
  return success(true);
}

export function previewVersionedMapping(
  input: Readonly<{
    mappingSetId: string;
    objectKey: string;
    pins: MappingVersionPins;
    rules: readonly VersionedRule[];
    rows: readonly MappingRow[];
    limit?: number;
  }>,
): DomainResult<VersionedMappingPreview> {
  const limit = input.limit ?? 20;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 20)
    return failure(
      'invariant-violation',
      'Private mapping previews are limited to 20 rows.',
    );
  const mappingSet: MappingSet = {
    id: input.mappingSetId,
    version: input.pins.mappingVersion,
    objectKey: input.objectKey,
    mappings: input.rules.map((entry) => ({
      target: entry.targetFieldKey,
      rules: [entry.rule],
    })),
  };
  const output: MappingPreviewRow[] = [];
  for (const source of input.rows.slice(0, limit)) {
    const transformed = transformRow(mappingSet, source);
    if (!transformed.ok) return transformed;
    output.push({
      source,
      transformed: transformed.value,
      fields: input.rules.map((entry) => ({
        targetField: entry.targetFieldKey,
        sourceFields: sourcesForRule(entry.rule),
        ruleId: entry.id,
        ruleKind: entry.rule.kind,
        ruleVersion: entry.version,
        value: transformed.value[entry.targetFieldKey] ?? '',
      })),
    });
  }
  return success({ pins: input.pins, rows: output });
}

export function parseBoundedCsvSample(
  bytes: Uint8Array,
  limit = 20,
  maximumCellCharacters = 10_000,
): DomainResult<CsvSample> {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 20)
    return failure('invariant-violation', 'CSV sample limit is invalid.');
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return failure('invariant-violation', 'CSV must use valid UTF-8 encoding.');
  }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const records: string[][] = [];
  let record: string[] = [];
  let value = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (character === '"') quoted = false;
      else value += character;
    } else if (character === '"' && value.length === 0) quoted = true;
    else if (character === ',') {
      record.push(value);
      value = '';
    } else if (character === '\n') {
      record.push(value);
      records.push(record);
      record = [];
      value = '';
      if (records.length >= limit + 1) break;
    } else if (character !== '\r') value += character;
    if (value.length > maximumCellCharacters)
      return failure(
        'invariant-violation',
        'CSV sample exceeds the configured cell limit.',
      );
  }
  if (records.length < limit + 1 && (record.length > 0 || value.length > 0)) {
    record.push(value);
    records.push(record);
  }
  const fields = records[0];
  if (
    fields === undefined ||
    fields.length === 0 ||
    new Set(fields).size !== fields.length
  )
    return failure(
      'invariant-violation',
      'CSV header fields must be present and unique.',
    );
  if (fields.some((field) => !nonEmptyString(field, 100)))
    return failure('invariant-violation', 'CSV header field is invalid.');
  const rows = records
    .slice(1)
    .map((values) =>
      Object.fromEntries(
        fields.map((field, index) => [field, values[index] ?? '']),
      ),
    );
  return success({ fields, rows });
}
