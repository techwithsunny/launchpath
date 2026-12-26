import type { ReactNode } from 'react';

import type { AssuranceRecords } from '@/db/assurance/records';

import type { Place } from './action-form';

export type RoomProps = Readonly<{
  records: AssuranceRecords;
  place: Place;
  canEdit: boolean;
  canApprove: boolean;
  userId: string;
  now: Date;
}>;

export const words = (value: string) => value.replaceAll('-', ' ');
export const dayOf = (value: Date | string) =>
  (typeof value === 'string' ? value : value.toISOString()).slice(0, 10);

type FieldProps = Readonly<{
  label: string;
  name: string;
  hint?: string;
  required?: boolean;
}>;

function Caption({ label, hint, required }: Omit<FieldProps, 'name'>) {
  return (
    <span>
      {label}
      {hint ? <small> {hint}</small> : null}
      {required === false && !hint ? <small> Optional</small> : null}
    </span>
  );
}

export function Field({
  type = 'text',
  value,
  min,
  max,
  step,
  ...field
}: FieldProps &
  Readonly<{
    type?: 'text' | 'date' | 'number';
    value?: string | number | null;
    min?: number;
    max?: number;
    step?: number;
  }>) {
  return (
    <label>
      <Caption {...field} />
      <input
        defaultValue={value ?? ''}
        max={max}
        min={min}
        name={field.name}
        required={field.required ?? true}
        step={step}
        type={type}
      />
    </label>
  );
}

export function TextArea({
  value,
  rows = 2,
  ...field
}: FieldProps & Readonly<{ value?: string | null; rows?: number }>) {
  return (
    <label>
      <Caption {...field} />
      <textarea
        defaultValue={value ?? ''}
        name={field.name}
        required={field.required ?? true}
        rows={rows}
      />
    </label>
  );
}

export function Select({
  options,
  value,
  empty,
  ...field
}: FieldProps &
  Readonly<{
    options: readonly (readonly [value: string, text: string])[];
    value?: string | null;
    empty?: string;
  }>) {
  return (
    <label>
      <Caption {...field} />
      <select
        defaultValue={value ?? (empty === undefined ? options[0]?.[0] : '')}
        name={field.name}
        required={field.required ?? true}
      >
        {empty === undefined ? null : <option value="">{empty}</option>}
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Pair({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="scope-item-editor__pair">{children}</div>;
}

export function Ticks({
  legend,
  name,
  options,
  value = [],
  none,
}: Readonly<{
  legend: string;
  name: string;
  options: readonly (readonly [value: string, text: string])[];
  value?: readonly string[];
  none: string;
}>) {
  return (
    <fieldset className="assurance-ticks">
      <legend>{legend}</legend>
      {options.length === 0 ? <p>{none}</p> : null}
      {options.map(([key, text]) => (
        <label key={key}>
          <input
            defaultChecked={value.includes(key)}
            name={`${name}[]`}
            type="checkbox"
            value={key}
          />
          <span>{text}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function RequirementTicks({
  records,
  value,
}: Readonly<{ records: AssuranceRecords; value?: readonly string[] }>) {
  return (
    <Ticks
      legend="Requirements this covers"
      name="requirementIds"
      none="No requirement is recorded yet."
      options={records.requirements.map((row) => [
        row.id,
        `${row.key} ${row.statement}`,
      ])}
      {...(value ? { value } : {})}
    />
  );
}

export function OwnerSelect({
  records,
  value,
  required = true,
}: Readonly<{
  records: AssuranceRecords;
  value?: string | null;
  required?: boolean;
}>) {
  return (
    <Select
      empty="Choose an owner"
      label="Owner"
      name="ownerStakeholderId"
      options={records.stakeholders.map((row) => [
        row.id,
        `${row.name}, ${row.role}`,
      ])}
      required={required}
      value={value ?? null}
    />
  );
}

const tones: Readonly<Record<string, string>> = {
  approved: 'confirmed',
  passed: 'confirmed',
  closed: 'confirmed',
  complete: 'confirmed',
  done: 'confirmed',
  signed: 'confirmed',
  satisfied: 'confirmed',
  ready: 'confirmed',
  attested: 'confirmed',
  proposed: 'submitted',
  'on-track': 'submitted',
  'in-progress': 'submitted',
  planned: 'submitted',
  'ready-with-conditions': 'submitted',
  failed: 'blocked',
  blocked: 'blocked',
  open: 'blocked',
  rejected: 'blocked',
  'not-ready': 'blocked',
};

/** The word carries the meaning; colour only backs it up. */
export function Status({ value }: Readonly<{ value: string }>) {
  return (
    <span
      className={`workflow-status workflow-status--${tones[value] ?? 'draft'}`}
    >
      {words(value)}
    </span>
  );
}

export function RecordCard({
  coordinate,
  title,
  status,
  children,
}: Readonly<{
  coordinate: string;
  title: string;
  status: string;
  children?: ReactNode;
}>) {
  return (
    <article className="scope-item-record assurance-record">
      <span>{coordinate}</span>
      <div className="assurance-record__title">
        <h3>{title}</h3>
        <Status value={status} />
      </div>
      {children}
    </article>
  );
}

export function Facts({
  rows,
}: Readonly<{ rows: readonly (readonly [string, ReactNode])[] }>) {
  return (
    <dl className="assurance-facts">
      {rows
        .filter(([, value]) => value !== null && value !== '')
        .map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
    </dl>
  );
}

export function Reveal({
  summary,
  children,
}: Readonly<{ summary: string; children: ReactNode }>) {
  return (
    <details className="assurance-reveal">
      <summary>{summary}</summary>
      {children}
    </details>
  );
}

export function Section({
  title,
  intro,
  children,
}: Readonly<{ title: string; intro: string; children: ReactNode }>) {
  return (
    <section className="assurance-section">
      <header>
        <h2>{title}</h2>
        <p>{intro}</p>
      </header>
      {children}
    </section>
  );
}
