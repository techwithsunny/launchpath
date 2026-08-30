'use client';

import { useActionState, useMemo, useRef, useState } from 'react';

import type {
  TargetFieldDefinition,
  TargetFieldType,
  TargetObjectKey,
} from '@/domain/versioned-mapping';
import { DEFAULT_TARGET_FIELD_VALIDATION_POLICY } from '@/domain/versioned-mapping';

import type {
  PrivateMappingSet,
  PrivateMappingWorkspace,
  PrivateTargetSchema,
} from '@/modules/data-migration/private-mapping-repository';

import {
  createMappingAction,
  createSchemaAction,
  mutateMappingAction,
  mutateSchemaAction,
  type MappingActionState,
} from './actions';

const initialState: MappingActionState = { status: 'idle' };

function ActionMessage({ state }: Readonly<{ state: MappingActionState }>) {
  return state.message ? (
    <p aria-live="polite" className="form-message" data-state={state.status}>
      {state.message}
    </p>
  ) : null;
}

function HiddenContext({
  workspaceSlug,
  projectSlug,
}: Readonly<{ workspaceSlug: string; projectSlug: string }>) {
  return (
    <>
      <input name="workspaceSlug" type="hidden" value={workspaceSlug} />
      <input name="projectSlug" type="hidden" value={projectSlug} />
    </>
  );
}

type EditableField = TargetFieldDefinition & Readonly<{ clientId: string }>;

const fieldTypes: readonly TargetFieldType[] = [
  'text',
  'email',
  'decimal',
  'date',
  'boolean',
  'reference',
];

const referenceTargets: readonly TargetObjectKey[] = [
  'organisation',
  'contact',
  'deal',
  'location',
  'user',
];

function SchemaFieldsEditor({
  schema,
}: Readonly<{ schema: PrivateTargetSchema }>) {
  const nextId = useRef(schema.fields.length);
  const [fields, setFields] = useState<readonly EditableField[]>(() =>
    schema.fields.map((field, index) => ({
      ...field,
      validationPolicy:
        field.validationPolicy ?? DEFAULT_TARGET_FIELD_VALIDATION_POLICY,
      clientId: `field-${index}`,
    })),
  );
  const errors = useMemo(() => {
    const keys = new Set<string>();
    return fields.map((field) => {
      if (!/^[a-z][a-z0-9_]{0,79}$/u.test(field.key))
        return 'Use a lowercase key such as external_id.';
      if (keys.has(field.key)) return 'Each field key must be unique.';
      keys.add(field.key);
      if (field.label.trim().length < 1)
        return 'Add a reviewer-friendly label.';
      if (field.dataType === 'reference' && field.referenceObjectKey === null)
        return 'Choose the published object this field references.';
      return null;
    });
  }, [fields]);
  const serialized = JSON.stringify(
    fields.map((field) => ({
      key: field.key,
      label: field.label,
      dataType: field.dataType,
      required: field.required,
      referenceObjectKey: field.referenceObjectKey,
      validationPolicy:
        field.validationPolicy ?? DEFAULT_TARGET_FIELD_VALIDATION_POLICY,
    })),
  );
  function update(index: number, change: Partial<TargetFieldDefinition>) {
    setFields((current) =>
      current.map((field, fieldIndex) =>
        fieldIndex === index ? { ...field, ...change } : field,
      ),
    );
  }
  function updatePolicy(
    index: number,
    change: Partial<NonNullable<TargetFieldDefinition['validationPolicy']>>,
  ) {
    const current =
      fields[index]?.validationPolicy ?? DEFAULT_TARGET_FIELD_VALIDATION_POLICY;
    update(index, { validationPolicy: { ...current, ...change } });
  }
  return (
    <fieldset className="mapping-structured-editor">
      <legend>Target fields</legend>
      <input name="fields" type="hidden" value={serialized} />
      <div className="mapping-field-rows">
        {fields.map((field, index) => (
          <div className="mapping-field-row" key={field.clientId}>
            <div className="mapping-field-row__number" aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </div>
            <label className="field">
              <span>Field key</span>
              <input
                aria-invalid={errors[index] ? true : undefined}
                maxLength={80}
                onChange={(event) => update(index, { key: event.target.value })}
                placeholder="external_id"
                value={field.key}
              />
            </label>
            <label className="field">
              <span>Display label</span>
              <input
                maxLength={160}
                onChange={(event) =>
                  update(index, { label: event.target.value })
                }
                placeholder="External ID"
                value={field.label}
              />
            </label>
            <label className="field">
              <span>Data type</span>
              <select
                onChange={(event) => {
                  const dataType = event.target.value as TargetFieldType;
                  update(index, {
                    dataType,
                    referenceObjectKey:
                      dataType === 'reference'
                        ? (field.referenceObjectKey ?? 'organisation')
                        : null,
                  });
                }}
                value={field.dataType}
              >
                {fieldTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </label>
            {field.dataType === 'reference' ? (
              <label className="field">
                <span>References</span>
                <select
                  onChange={(event) =>
                    update(index, {
                      referenceObjectKey: event.target.value as TargetObjectKey,
                    })
                  }
                  value={field.referenceObjectKey ?? 'organisation'}
                >
                  {referenceTargets.map((target) => (
                    <option key={target} value={target}>
                      {target}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="mapping-checkbox">
              <input
                checked={field.required}
                onChange={(event) =>
                  update(index, { required: event.target.checked })
                }
                type="checkbox"
              />
              <span>Required</span>
            </label>
            <label className="mapping-checkbox">
              <input
                checked={field.validationPolicy?.unique ?? false}
                onChange={(event) =>
                  updatePolicy(index, { unique: event.target.checked })
                }
                type="checkbox"
              />
              <span>Unique</span>
            </label>
            <label className="field">
              <span>Requires field when present</span>
              <select
                onChange={(event) =>
                  updatePolicy(index, {
                    relationshipRequiredField: event.target.value || null,
                  })
                }
                value={field.validationPolicy?.relationshipRequiredField ?? ''}
              >
                <option value="">No relationship rule</option>
                {fields
                  .filter((candidate) => candidate.key !== field.key)
                  .map((candidate) => (
                    <option key={candidate.clientId} value={candidate.key}>
                      {candidate.label || candidate.key || 'Unnamed field'}
                    </option>
                  ))}
              </select>
            </label>
            <label className="field">
              <span>Must differ from</span>
              <select
                onChange={(event) =>
                  updatePolicy(index, {
                    notEqualField: event.target.value || null,
                  })
                }
                value={field.validationPolicy?.notEqualField ?? ''}
              >
                <option value="">No business rule</option>
                {fields
                  .filter((candidate) => candidate.key !== field.key)
                  .map((candidate) => (
                    <option key={candidate.clientId} value={candidate.key}>
                      {candidate.label || candidate.key || 'Unnamed field'}
                    </option>
                  ))}
              </select>
            </label>
            <button
              aria-label={`Remove ${field.label || `field ${index + 1}`}`}
              className="mapping-remove-control"
              onClick={() =>
                setFields((current) =>
                  current.filter((_, item) => item !== index),
                )
              }
              type="button"
            >
              Remove
            </button>
            {errors[index] ? (
              <p className="mapping-inline-error">{errors[index]}</p>
            ) : null}
          </div>
        ))}
      </div>
      <button
        className="button button--quiet mapping-add-control"
        disabled={fields.length >= 100}
        onClick={() => {
          const clientId = `field-new-${nextId.current}`;
          nextId.current += 1;
          setFields((current) => [
            ...current,
            {
              clientId,
              key: '',
              label: '',
              dataType: 'text',
              required: false,
              referenceObjectKey: null,
              validationPolicy: DEFAULT_TARGET_FIELD_VALIDATION_POLICY,
            },
          ]);
        }}
        type="button"
      >
        + Add target field
      </button>
      <small>
        Fields are ordered, versioned, and checked before publication. Reference
        fields can point only to published targets in this project.
      </small>
    </fieldset>
  );
}

function SchemaCard({
  schema,
  workspaceSlug,
  projectSlug,
  canEdit,
  canPublish,
}: Readonly<{
  schema: PrivateTargetSchema;
  workspaceSlug: string;
  projectSlug: string;
  canEdit: boolean;
  canPublish: boolean;
}>) {
  const [state, action, pending] = useActionState(
    mutateSchemaAction,
    initialState,
  );
  const editable = schema.status === 'draft' && canEdit;
  return (
    <article className="mapping-version-card" data-status={schema.status}>
      <header>
        <div>
          <span>{schema.key}</span>
          <h3>{schema.name}</h3>
        </div>
        <strong>
          Schema v{schema.versionNumber} · {schema.status}
        </strong>
      </header>
      {editable ? (
        <div className="mapping-editor-form">
          <form action={action} className="mapping-rule-form">
            <HiddenContext
              projectSlug={projectSlug}
              workspaceSlug={workspaceSlug}
            />
            <input name="schemaId" type="hidden" value={schema.id} />
            <input
              name="expectedVersion"
              type="hidden"
              value={schema.version}
            />
            <input name="intent" type="hidden" value="save" />
            <label className="field">
              <span>Schema name</span>
              <input defaultValue={schema.name} maxLength={160} name="name" />
            </label>
            <SchemaFieldsEditor schema={schema} />
            <button
              className="button button--quiet"
              disabled={pending}
              type="submit"
            >
              {pending ? 'Saving…' : 'Save draft'}
            </button>
          </form>
          {canPublish ? (
            <form action={action} className="mapping-lifecycle-actions">
              <HiddenContext
                projectSlug={projectSlug}
                workspaceSlug={workspaceSlug}
              />
              <input name="schemaId" type="hidden" value={schema.id} />
              <input
                name="expectedVersion"
                type="hidden"
                value={schema.version}
              />
              <input name="intent" type="hidden" value="publish" />
              <p className="form-message">
                Publication uses only the last saved revision. Save edits first.
              </p>
              <button
                className="button"
                disabled={pending || schema.fields.length === 0}
                type="submit"
              >
                Publish saved v{schema.versionNumber}.{schema.version}
              </button>
            </form>
          ) : null}
          <ActionMessage state={state} />
        </div>
      ) : (
        <>
          <ul className="mapping-field-list">
            {schema.fields.map((field) => (
              <li key={field.key}>
                <code>{field.key}</code>
                <span>{field.label}</span>
                <small>
                  {field.dataType}
                  {field.required ? ' · required' : ''}
                  {field.referenceObjectKey
                    ? ` · → ${field.referenceObjectKey}`
                    : ''}
                </small>
              </li>
            ))}
          </ul>
          {canEdit ? (
            <form action={action} className="mapping-inline-action">
              <HiddenContext
                projectSlug={projectSlug}
                workspaceSlug={workspaceSlug}
              />
              <input name="schemaId" type="hidden" value={schema.id} />
              <input
                name="expectedVersion"
                type="hidden"
                value={schema.version}
              />
              <input name="intent" type="hidden" value="clone" />
              <button
                className="button button--quiet"
                disabled={pending}
                type="submit"
              >
                {pending ? 'Opening…' : 'Clone as next draft'}
              </button>
              <ActionMessage state={state} />
            </form>
          ) : null}
        </>
      )}
    </article>
  );
}

const ruleKinds = [
  'copy',
  'rename',
  'fixed',
  'date',
  'enum',
  'concatenate',
  'split',
  'trim',
  'case',
  'lookup',
] as const;
type RuleKind = (typeof ruleKinds)[number];
type Pair = Readonly<{ id: string; from: string; to: string }>;

function PairRows({
  label,
  pairs,
  onChange,
}: Readonly<{
  label: string;
  pairs: readonly Pair[];
  onChange: (pairs: readonly Pair[]) => void;
}>) {
  const nextId = useRef(pairs.length);
  return (
    <fieldset className="mapping-pair-editor">
      <legend>{label}</legend>
      {pairs.map((pair, index) => (
        <div className="mapping-pair-row" key={pair.id}>
          <label className="field">
            <span>Source value</span>
            <input
              maxLength={200}
              onChange={(event) =>
                onChange(
                  pairs.map((entry, pairIndex) =>
                    pairIndex === index
                      ? { ...entry, from: event.target.value }
                      : entry,
                  ),
                )
              }
              placeholder="A"
              value={pair.from}
            />
          </label>
          <span aria-hidden="true" className="mapping-pair-arrow">
            →
          </span>
          <label className="field">
            <span>Output value</span>
            <input
              maxLength={10_000}
              onChange={(event) =>
                onChange(
                  pairs.map((entry, pairIndex) =>
                    pairIndex === index
                      ? { ...entry, to: event.target.value }
                      : entry,
                  ),
                )
              }
              placeholder="Alpha"
              value={pair.to}
            />
          </label>
          <button
            aria-label={`Remove value pair ${index + 1}`}
            className="mapping-remove-control"
            disabled={pairs.length <= 1}
            onClick={() => onChange(pairs.filter((_, item) => item !== index))}
            type="button"
          >
            Remove
          </button>
        </div>
      ))}
      <button
        className="button button--quiet mapping-add-control"
        disabled={pairs.length >= 100}
        onClick={() => {
          const id = `pair-${nextId.current}`;
          nextId.current += 1;
          onChange([...pairs, { id, from: '', to: '' }]);
        }}
        type="button"
      >
        + Add value pair
      </button>
    </fieldset>
  );
}

function RuleConfigurationEditor({ kind }: Readonly<{ kind: RuleKind }>) {
  const [source, setSource] = useState('');
  const [fixedValue, setFixedValue] = useState('');
  const [dateInput, setDateInput] = useState<'DD/MM/YYYY' | 'YYYY-MM-DD'>(
    'YYYY-MM-DD',
  );
  const [separator, setSeparator] = useState(' ');
  const [splitIndex, setSplitIndex] = useState(0);
  const [caseMode, setCaseMode] = useState<'lower' | 'upper' | 'title'>(
    'title',
  );
  const [sources, setSources] = useState<readonly string[]>(['', '']);
  const [pairs, setPairs] = useState<readonly Pair[]>([
    { id: 'pair-0', from: '', to: '' },
  ]);
  const configuration = useMemo(() => {
    if (kind === 'fixed') return { value: fixedValue };
    if (kind === 'concatenate') return { sources, separator };
    if (kind === 'date') return { source, input: dateInput };
    if (kind === 'enum')
      return {
        source,
        values: pairs.map(({ from, to }) => ({ from, to })),
      };
    if (kind === 'split') return { source, separator, index: splitIndex };
    if (kind === 'case') return { source, mode: caseMode };
    if (kind === 'lookup')
      return {
        source,
        syntheticReference: true,
        table: pairs.map(({ from, to }) => ({ from, to })),
      };
    return { source };
  }, [
    caseMode,
    dateInput,
    fixedValue,
    kind,
    pairs,
    separator,
    source,
    sources,
    splitIndex,
  ]);
  const pairError =
    (kind === 'enum' || kind === 'lookup') &&
    (pairs.some(
      (pair) => pair.from.trim().length === 0 || pair.to.trim().length === 0,
    ) ||
      new Set(pairs.map((pair) => pair.from)).size !== pairs.length)
      ? 'Every source value needs one unique output value.'
      : null;
  return (
    <fieldset className="mapping-structured-editor mapping-transform-editor">
      <legend>Transform inputs</legend>
      <input
        name="configuration"
        type="hidden"
        value={JSON.stringify(configuration)}
      />
      {kind !== 'fixed' && kind !== 'concatenate' ? (
        <label className="field">
          <span>Source column</span>
          <input
            maxLength={100}
            onChange={(event) => setSource(event.target.value)}
            placeholder="company_name"
            required
            value={source}
          />
          <small>Use the exact UTF-8 CSV header.</small>
        </label>
      ) : null}
      {kind === 'fixed' ? (
        <label className="field">
          <span>Fixed output</span>
          <input
            maxLength={10_000}
            onChange={(event) => setFixedValue(event.target.value)}
            placeholder="synthetic"
            value={fixedValue}
          />
        </label>
      ) : null}
      {kind === 'date' ? (
        <label className="field">
          <span>Input date format</span>
          <select
            onChange={(event) =>
              setDateInput(event.target.value as typeof dateInput)
            }
            value={dateInput}
          >
            <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            <option value="DD/MM/YYYY">DD/MM/YYYY</option>
          </select>
        </label>
      ) : null}
      {kind === 'enum' || kind === 'lookup' ? (
        <>
          <PairRows
            label={
              kind === 'lookup' ? 'Synthetic reference table' : 'Enum values'
            }
            onChange={setPairs}
            pairs={pairs}
          />
          {pairError ? (
            <p className="mapping-inline-error">{pairError}</p>
          ) : null}
        </>
      ) : null}
      {kind === 'concatenate' ? (
        <fieldset className="mapping-source-list">
          <legend>Source columns</legend>
          {sources.map((entry, index) => (
            <div key={`source-${index}`}>
              <label className="field">
                <span>Column {index + 1}</span>
                <input
                  maxLength={100}
                  onChange={(event) =>
                    setSources((current) =>
                      current.map((value, item) =>
                        item === index ? event.target.value : value,
                      ),
                    )
                  }
                  placeholder={index === 0 ? 'first_name' : 'last_name'}
                  required
                  value={entry}
                />
              </label>
              <button
                aria-label={`Remove source column ${index + 1}`}
                className="mapping-remove-control"
                disabled={sources.length <= 2}
                onClick={() =>
                  setSources((current) =>
                    current.filter((_, item) => item !== index),
                  )
                }
                type="button"
              >
                Remove
              </button>
            </div>
          ))}
          <button
            className="button button--quiet mapping-add-control"
            disabled={sources.length >= 10}
            onClick={() => setSources((current) => [...current, ''])}
            type="button"
          >
            + Add source column
          </button>
        </fieldset>
      ) : null}
      {kind === 'concatenate' || kind === 'split' ? (
        <label className="field">
          <span>Separator</span>
          <input
            maxLength={8}
            onChange={(event) => setSeparator(event.target.value)}
            value={separator}
          />
        </label>
      ) : null}
      {kind === 'split' ? (
        <label className="field">
          <span>Segment index</span>
          <input
            max={100}
            min={0}
            onChange={(event) => setSplitIndex(event.target.valueAsNumber)}
            type="number"
            value={splitIndex}
          />
          <small>Zero selects the first segment.</small>
        </label>
      ) : null}
      {kind === 'case' ? (
        <label className="field">
          <span>Output case</span>
          <select
            onChange={(event) =>
              setCaseMode(event.target.value as typeof caseMode)
            }
            value={caseMode}
          >
            <option value="title">Title case</option>
            <option value="lower">Lowercase</option>
            <option value="upper">Uppercase</option>
          </select>
        </label>
      ) : null}
      <small>
        Inputs are converted into a bounded deterministic rule. Lookup tables
        are always marked synthetic and never call an external system.
      </small>
    </fieldset>
  );
}

function MappingCard({
  mapping,
  schema,
  workspaceSlug,
  projectSlug,
  canEdit,
  canPublish,
}: Readonly<{
  mapping: PrivateMappingSet;
  schema: PrivateTargetSchema | undefined;
  workspaceSlug: string;
  projectSlug: string;
  canEdit: boolean;
  canPublish: boolean;
}>) {
  const [state, action, pending] = useActionState(
    mutateMappingAction,
    initialState,
  );
  const [kind, setKind] = useState<RuleKind>('copy');
  const editable = mapping.status === 'draft' && canEdit;
  return (
    <article className="mapping-version-card" data-status={mapping.status}>
      <header>
        <div>
          <span>{mapping.targetObjectKey}</span>
          <h3>{mapping.name}</h3>
        </div>
        <strong>
          Mapping v{mapping.versionNumber} · {mapping.status}
        </strong>
      </header>
      <dl className="mapping-pins">
        <div>
          <dt>Upload</dt>
          <dd>{mapping.uploadChecksum.slice(0, 21)}…</dd>
        </div>
        <div>
          <dt>Target schema</dt>
          <dd>v{mapping.targetSchemaVersion}</dd>
        </div>
        <div>
          <dt>Mapping revision</dt>
          <dd>
            v{mapping.versionNumber}.{mapping.version}
          </dd>
        </div>
        <div>
          <dt>Transform policy</dt>
          <dd>v1</dd>
        </div>
      </dl>
      <ul className="mapping-rule-list">
        {mapping.rules.map((entry) => (
          <li key={entry.id}>
            <code>{entry.targetFieldKey}</code>
            <span>{entry.rule.kind}</span>
            <small>
              rule v{entry.version} ·{' '}
              {'source' in entry.rule
                ? entry.rule.source
                : entry.rule.kind === 'concatenate'
                  ? entry.rule.sources.join(' + ')
                  : 'fixed'}
            </small>
            {editable &&
            schema?.fields.find((field) => field.key === entry.targetFieldKey)
              ?.required === false ? (
              <form action={action}>
                <HiddenContext
                  projectSlug={projectSlug}
                  workspaceSlug={workspaceSlug}
                />
                <input name="mappingSetId" type="hidden" value={mapping.id} />
                <input
                  name="expectedVersion"
                  type="hidden"
                  value={mapping.version}
                />
                <input
                  name="targetFieldKey"
                  type="hidden"
                  value={entry.targetFieldKey}
                />
                <input name="intent" type="hidden" value="remove-rule" />
                <button
                  className="mapping-remove-control"
                  disabled={pending}
                  type="submit"
                >
                  Remove optional rule
                </button>
              </form>
            ) : null}
          </li>
        ))}
      </ul>
      {editable ? (
        <div className="mapping-editor-form">
          <form action={action} className="mapping-rule-form">
            <HiddenContext
              projectSlug={projectSlug}
              workspaceSlug={workspaceSlug}
            />
            <input name="mappingSetId" type="hidden" value={mapping.id} />
            <input
              name="expectedVersion"
              type="hidden"
              value={mapping.version}
            />
            <input name="intent" type="hidden" value="save-rule" />
            <div className="mapping-rule-grid">
              <label className="field">
                <span>Target field</span>
                <select name="targetFieldKey" required>
                  <option value="">Choose a field</option>
                  {schema?.fields.map((field) => (
                    <option key={field.key} value={field.key}>
                      {field.label} · {field.key}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Transform</span>
                <select
                  name="kind"
                  onChange={(event) => setKind(event.target.value as RuleKind)}
                  value={kind}
                >
                  {ruleKinds.map((value) => (
                    <option key={value} value={value}>
                      {value.replaceAll('-', ' ')}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <RuleConfigurationEditor key={kind} kind={kind} />
            <button
              className="button button--quiet"
              disabled={pending}
              type="submit"
            >
              {pending ? 'Saving…' : 'Save transform'}
            </button>
          </form>
          <div className="mapping-form-actions mapping-lifecycle-actions">
            <form action={action}>
              <HiddenContext
                projectSlug={projectSlug}
                workspaceSlug={workspaceSlug}
              />
              <input name="mappingSetId" type="hidden" value={mapping.id} />
              <input
                name="expectedVersion"
                type="hidden"
                value={mapping.version}
              />
              <input name="intent" type="hidden" value="preview" />
              <button
                className="button button--quiet"
                disabled={pending || mapping.rules.length === 0}
                type="submit"
              >
                Preview saved revision
              </button>
            </form>
            {canPublish ? (
              <form action={action}>
                <HiddenContext
                  projectSlug={projectSlug}
                  workspaceSlug={workspaceSlug}
                />
                <input name="mappingSetId" type="hidden" value={mapping.id} />
                <input
                  name="expectedVersion"
                  type="hidden"
                  value={mapping.version}
                />
                <input name="intent" type="hidden" value="publish" />
                <button
                  className="button"
                  disabled={pending || mapping.rules.length === 0}
                  type="submit"
                >
                  Publish saved revision
                </button>
              </form>
            ) : null}
          </div>
          <ActionMessage state={state} />
        </div>
      ) : canEdit ? (
        <form action={action} className="mapping-inline-action">
          <HiddenContext
            projectSlug={projectSlug}
            workspaceSlug={workspaceSlug}
          />
          <input name="mappingSetId" type="hidden" value={mapping.id} />
          <input name="expectedVersion" type="hidden" value={mapping.version} />
          <button
            className="button button--quiet"
            disabled={pending}
            name="intent"
            type="submit"
            value="preview"
          >
            Preview exact version
          </button>
          <button
            className="button button--quiet"
            disabled={pending}
            name="intent"
            type="submit"
            value="clone"
          >
            Clone as next draft
          </button>
          <ActionMessage state={state} />
        </form>
      ) : null}
      {state.preview ? (
        <section className="mapping-preview" aria-label="Mapping preview">
          <header>
            <strong>Bounded deterministic preview</strong>
            <span>
              {state.preview.rows.length} synthetic rows · mapping v
              {state.preview.mappingVersion}.
              {state.preview.mappingRecordVersion}
            </span>
          </header>
          {state.preview.rows.map((row, index) => (
            <article key={`${state.preview?.mappingSetId}:${index}`}>
              <span>Source row {index + 1}</span>
              <dl>
                {row.fields.map((field) => (
                  <div key={field.targetField}>
                    <dt>{field.targetField}</dt>
                    <dd>{field.value || '—'}</dd>
                    <small>
                      {field.sourceFields.length > 0
                        ? field.sourceFields
                            .map(
                              (source) =>
                                `${source}=${row.source[source] ?? ''}`,
                            )
                            .join(', ')
                        : 'fixed value'}{' '}
                      → {field.ruleKind} / rule v{field.ruleVersion}
                    </small>
                  </div>
                ))}
              </dl>
            </article>
          ))}
        </section>
      ) : null}
    </article>
  );
}

export function MappingWorkbench({
  workspaceSlug,
  projectSlug,
  projectVersion,
  canEdit,
  canPublish,
  workspace,
}: Readonly<{
  workspaceSlug: string;
  projectSlug: string;
  projectVersion: number;
  canEdit: boolean;
  canPublish: boolean;
  workspace: PrivateMappingWorkspace;
}>) {
  const [schemaState, schemaAction, schemaPending] = useActionState(
    createSchemaAction,
    initialState,
  );
  const [mappingState, mappingAction, mappingPending] = useActionState(
    createMappingAction,
    initialState,
  );
  const publishedSchemas = workspace.schemas.filter(
    (schema) => schema.status === 'published',
  );
  return (
    <div className="mapping-workbench">
      <section aria-labelledby="target-schema-heading">
        <header className="mapping-section-heading">
          <div>
            <span>01 / Data contract</span>
            <h2 id="target-schema-heading">Target schema versions</h2>
          </div>
          <p>{workspace.schemas.length} versions</p>
        </header>
        {canEdit ? (
          <form action={schemaAction} className="mapping-create-form">
            <HiddenContext
              projectSlug={projectSlug}
              workspaceSlug={workspaceSlug}
            />
            <input name="projectVersion" type="hidden" value={projectVersion} />
            <label className="field">
              <span>Canonical target</span>
              <select name="key">
                <option value="organisation">Organisation</option>
                <option value="contact">Contact</option>
                <option value="deal">Deal</option>
                <option value="location">Location</option>
                <option value="user">User</option>
              </select>
            </label>
            <label className="field">
              <span>Schema name</span>
              <input
                defaultValue="Synthetic migration contract"
                maxLength={160}
                name="name"
              />
            </label>
            <button className="button" disabled={schemaPending} type="submit">
              {schemaPending ? 'Opening…' : 'Open schema draft'}
            </button>
            <ActionMessage state={schemaState} />
          </form>
        ) : (
          <p className="form-message" role="status">
            Your workspace role can review schema evidence but cannot edit it.
          </p>
        )}
        <div className="mapping-version-grid">
          {workspace.schemas.map((schema) => (
            <SchemaCard
              canEdit={canEdit}
              canPublish={canPublish}
              key={schema.id}
              projectSlug={projectSlug}
              schema={schema}
              workspaceSlug={workspaceSlug}
            />
          ))}
        </div>
      </section>

      <section aria-labelledby="mapping-set-heading">
        <header className="mapping-section-heading">
          <div>
            <span>02 / Transformation contract</span>
            <h2 id="mapping-set-heading">Upload-pinned mapping versions</h2>
          </div>
          <p>{workspace.mappings.length} versions</p>
        </header>
        {canEdit ? (
          workspace.uploads.length > 0 && publishedSchemas.length > 0 ? (
            <form action={mappingAction} className="mapping-create-form">
              <HiddenContext
                projectSlug={projectSlug}
                workspaceSlug={workspaceSlug}
              />
              <label className="field">
                <span>Mapping name</span>
                <input
                  defaultValue="Synthetic source mapping"
                  maxLength={160}
                  name="name"
                />
              </label>
              <label className="field">
                <span>Validated upload</span>
                <select name="uploadId">
                  {workspace.uploads.map((upload) => (
                    <option key={upload.id} value={upload.id}>
                      {upload.safeFilename} · {upload.rowCount} rows
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Published target</span>
                <select name="schemaId">
                  {publishedSchemas.map((schema) => (
                    <option key={schema.id} value={schema.id}>
                      {schema.key} · schema v{schema.versionNumber}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="button"
                disabled={mappingPending}
                type="submit"
              >
                {mappingPending ? 'Opening…' : 'Open mapping draft'}
              </button>
              <ActionMessage state={mappingState} />
            </form>
          ) : (
            <p className="mapping-empty-callout">
              Keep one validated upload active and publish a target schema to
              open a mapping draft.
            </p>
          )
        ) : null}
        <div className="mapping-version-grid">
          {workspace.mappings.map((mapping) => (
            <MappingCard
              canEdit={canEdit}
              canPublish={canPublish}
              key={mapping.id}
              mapping={mapping}
              projectSlug={projectSlug}
              schema={workspace.schemas.find(
                (schema) => schema.id === mapping.targetObjectId,
              )}
              workspaceSlug={workspaceSlug}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
