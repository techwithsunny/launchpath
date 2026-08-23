import type { ReactNode } from 'react';

import { StatusBadge, type StatusTone } from './status-badge';

export function PageHeading({
  title,
  description,
  meta,
  actions,
}: Readonly<{
  title: string;
  description?: string;
  meta?: ReactNode;
  actions?: ReactNode;
}>) {
  return (
    <header className="page-heading">
      <div>
        {meta ? <div className="page-heading__meta">{meta}</div> : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="page-heading__actions">{actions}</div> : null}
    </header>
  );
}

export function Panel({
  title,
  description,
  children,
}: Readonly<{
  title?: string;
  description?: string;
  children: ReactNode;
}>) {
  return (
    <section className="panel">
      {title ? (
        <header className="panel__header">
          <h2>{title}</h2>
          {description ? <p>{description}</p> : null}
        </header>
      ) : null}
      <div className="panel__content">{children}</div>
    </section>
  );
}

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: Readonly<{
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}>) {
  const helpId = `${id}-help`;
  return (
    <div className="field" data-invalid={error ? 'true' : undefined}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <p className="field__error" id={helpId} role="alert">
          <span aria-hidden="true">!</span> {error}
        </p>
      ) : hint ? (
        <p className="field__hint" id={helpId}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function ErrorSummary({
  title,
  errors,
}: Readonly<{
  title: string;
  errors: readonly Readonly<{
    fieldId: string;
    label: string;
    message: string;
  }>[];
}>) {
  const headingId = `${errors[0]?.fieldId ?? 'form'}-error-summary`;
  return (
    <div className="error-summary" role="alert" aria-labelledby={headingId}>
      <h3 id={headingId}>{title}</h3>
      <ul>
        {errors.map((error) => (
          <li key={error.fieldId}>
            <a href={`#${error.fieldId}`}>
              {error.label}: {error.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DataTable({
  caption,
  headers,
  rows,
}: Readonly<{
  caption: string;
  headers: readonly string[];
  rows: ReadonlyArray<ReadonlyArray<ReactNode>>;
}>) {
  return (
    <div
      className="table-scroll"
      tabIndex={0}
      role="region"
      aria-label={caption}
    >
      <table className="data-table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) =>
                cellIndex === 0 ? (
                  <th key={cellIndex} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td key={cellIndex}>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: Readonly<{
  title: string;
  description: string;
  action?: ReactNode;
}>) {
  return (
    <div className="state-message">
      <span className="state-message__mark" aria-hidden="true">
        ○
      </span>
      <h2>{title}</h2>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function ErrorState({
  title,
  description,
  action,
}: Readonly<{
  title: string;
  description: string;
  action?: ReactNode;
}>) {
  return (
    <div className="state-message state-message--error" role="alert">
      <span className="state-message__mark" aria-hidden="true">
        !
      </span>
      <h2>{title}</h2>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function StatusExample({
  tone,
  children,
}: {
  tone: StatusTone;
  children: ReactNode;
}) {
  return <StatusBadge tone={tone}>{children}</StatusBadge>;
}
