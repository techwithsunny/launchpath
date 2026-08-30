import { failure, success, type DomainResult } from './errors';

export type MappingRule =
  | Readonly<{ kind: 'copy'; source: string }>
  | Readonly<{ kind: 'rename'; source: string }>
  | Readonly<{ kind: 'fixed'; value: string }>
  | Readonly<{
      kind: 'date';
      source: string;
      input: 'DD/MM/YYYY' | 'YYYY-MM-DD';
    }>
  | Readonly<{
      kind: 'enum';
      source: string;
      values: Readonly<Record<string, string>>;
    }>
  | Readonly<{
      kind: 'concatenate';
      sources: readonly string[];
      separator: string;
    }>
  | Readonly<{
      kind: 'split';
      source: string;
      separator: string;
      index: number;
    }>
  | Readonly<{ kind: 'trim'; source: string }>
  | Readonly<{
      kind: 'case';
      source: string;
      mode: 'lower' | 'upper' | 'title';
    }>
  | Readonly<{
      kind: 'lookup';
      source: string;
      syntheticReference: true;
      table: Readonly<Record<string, string>>;
    }>;

export type FieldMapping = Readonly<{
  target: string;
  rules: readonly MappingRule[];
}>;

export type MappingSet = Readonly<{
  id: string;
  version: number;
  objectKey: string;
  mappings: readonly FieldMapping[];
}>;

export type MappingRow = Readonly<Record<string, string>>;

function read(row: MappingRow, source: string): DomainResult<string> {
  return Object.hasOwn(row, source)
    ? success(row[source] ?? '')
    : failure('missing-evidence', `Source field "${source}" is missing.`);
}

function dateToIso(
  value: string,
  input: 'DD/MM/YYYY' | 'YYYY-MM-DD',
): string | null {
  const match =
    input === 'DD/MM/YYYY'
      ? /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
      : /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] =
    input === 'DD/MM/YYYY'
      ? [match[3], match[2], match[1]]
      : [match[1], match[2], match[3]];
  const iso = `${year}-${month}-${day}`;
  const parsed = new Date(`${iso}T00:00:00.000Z`);
  return Number.isNaN(parsed.valueOf()) ||
    parsed.toISOString().slice(0, 10) !== iso
    ? null
    : iso;
}

function titleCase(value: string): string {
  return value
    .toLocaleLowerCase('en-GB')
    .replace(/(^|\s)\S/g, (letter) => letter.toLocaleUpperCase('en-GB'));
}

export function validateMappingSet(
  mappingSet: MappingSet,
): DomainResult<MappingSet> {
  if (mappingSet.version < 1 || !Number.isInteger(mappingSet.version))
    return failure(
      'invariant-violation',
      'Mapping-set version must be a positive integer.',
    );
  if (
    new Set(mappingSet.mappings.map(({ target }) => target)).size !==
    mappingSet.mappings.length
  )
    return failure(
      'invariant-violation',
      'Each target field may be mapped only once.',
    );
  for (const mapping of mappingSet.mappings) {
    if (mapping.rules.length !== 1)
      return failure(
        'invariant-violation',
        `Target "${mapping.target}" needs exactly one deterministic transform.`,
      );
    const rule = mapping.rules[0];
    if (!rule) continue;
    if (
      rule.kind === 'concatenate' &&
      (rule.sources.length < 2 || rule.separator.length > 8)
    )
      return failure(
        'invariant-violation',
        'Concatenate needs two sources and a short separator.',
      );
    if (
      rule.kind === 'split' &&
      (rule.separator.length === 0 || rule.index < 0)
    )
      return failure(
        'invariant-violation',
        'Split needs a separator and non-negative index.',
      );
    if (rule.kind === 'enum' && Object.keys(rule.values).length === 0)
      return failure(
        'invariant-violation',
        'Enum mapping needs at least one value pair.',
      );
    if (rule.kind === 'lookup' && Object.keys(rule.table).length === 0)
      return failure(
        'invariant-violation',
        'Lookup needs a synthetic reference table.',
      );
  }
  return success(mappingSet);
}

export function mappingRuleSourceFields(rule: MappingRule): readonly string[] {
  if (rule.kind === 'fixed') return [];
  if (rule.kind === 'concatenate') return rule.sources;
  return [rule.source];
}

export function transformMappingRule(
  rule: MappingRule,
  row: MappingRow,
): DomainResult<string> {
  if (rule.kind === 'fixed') return success(rule.value);
  if (rule.kind === 'concatenate') {
    const values = rule.sources.map((source) => read(row, source));
    const error = values.find((value) => !value.ok);
    return error && !error.ok
      ? error
      : success(
          values
            .map((value) => (value.ok ? value.value : ''))
            .join(rule.separator),
        );
  }
  const source = read(row, rule.source);
  if (!source.ok) return source;
  if (rule.kind === 'copy' || rule.kind === 'rename') return source;
  if (rule.kind === 'trim') return success(source.value.trim());
  if (rule.kind === 'case')
    return success(
      rule.mode === 'lower'
        ? source.value.toLocaleLowerCase('en-GB')
        : rule.mode === 'upper'
          ? source.value.toLocaleUpperCase('en-GB')
          : titleCase(source.value),
    );
  if (rule.kind === 'split')
    return success(source.value.split(rule.separator)[rule.index] ?? '');
  if (rule.kind === 'date') {
    const value = dateToIso(source.value, rule.input);
    return value
      ? success(value)
      : failure(
          'invariant-violation',
          `"${source.value}" is not a valid ${rule.input} date.`,
        );
  }
  const values = rule.kind === 'enum' ? rule.values : rule.table;
  if (!Object.hasOwn(values, source.value))
    return failure(
      'missing-evidence',
      `No ${rule.kind} value exists for "${source.value}".`,
    );
  const value = values[source.value];
  return value === undefined
    ? failure(
        'missing-evidence',
        `No ${rule.kind} value exists for "${source.value}".`,
      )
    : success(value);
}

export function transformRow(
  mappingSet: MappingSet,
  row: MappingRow,
): DomainResult<MappingRow> {
  const valid = validateMappingSet(mappingSet);
  if (!valid.ok) return valid;
  const output: Record<string, string> = {};
  for (const mapping of mappingSet.mappings) {
    const rule = mapping.rules[0];
    if (!rule) continue;
    const result = transformMappingRule(rule, row);
    if (!result.ok) return result;
    output[mapping.target] = result.value;
  }
  return success(output);
}

export function previewMapping(
  mappingSet: MappingSet,
  rows: readonly MappingRow[],
  limit = 20,
): DomainResult<readonly MappingRow[]> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100)
    return failure(
      'invariant-violation',
      'Preview limit must be between 1 and 100 rows.',
    );
  const output: MappingRow[] = [];
  for (const row of rows.slice(0, limit)) {
    const result = transformRow(mappingSet, row);
    if (!result.ok) return result;
    output.push(result.value);
  }
  return success(output);
}
