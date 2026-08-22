import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { StatusBadge } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import type { DataMigrationCatalogue } from '@/modules/data-migration/catalogue';

import { getPublicDataMigrationCatalogue } from './data';

export const metadata: Metadata = {
  title: 'Juniper Metrics data migration laboratory',
  description:
    'Versioned target schemas and safe synthetic CSV fixtures for the fictional Juniper Metrics migration.',
};

export function generateStaticParams() {
  return [{ projectSlug: juniperMetricsSeed.project.slug }];
}

const byteFormatter = new Intl.NumberFormat('en-GB');
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

function Catalogue({
  catalogue,
}: Readonly<{ catalogue: DataMigrationCatalogue }>) {
  return (
    <>
      <header className="data-cover">
        <div>
          <Link href={`/projects/${catalogue.projectSlug}`}>
            {catalogue.customerName} overview
          </Link>
          <span>Data migration laboratory</span>
          <h1>Target schemas & synthetic files</h1>
          <p>
            Versioned destinations and deliberately imperfect CSV fixtures
            establish a safe, deterministic migration boundary.
          </p>
          <p className="fictional-notice">{catalogue.fictionalNotice}</p>
        </div>
        <dl>
          <div>
            <dt>Target objects</dt>
            <dd>{catalogue.objects.length}</dd>
          </div>
          <div>
            <dt>Fixture files</dt>
            <dd>{catalogue.files.length}</dd>
          </div>
          <div>
            <dt>Boundary</dt>
            <dd>
              <StatusBadge tone="ready">Synthetic only</StatusBadge>
            </dd>
          </div>
        </dl>
      </header>

      <section
        className="upload-contract"
        aria-labelledby="upload-contract-title"
      >
        <div>
          <span>Validated upload boundary</span>
          <h2 id="upload-contract-title">CSV enters through a narrow door.</h2>
          <p>
            Filenames stay display metadata. Raw rows live only in expiring
            object storage under opaque keys; the database keeps validation and
            checksum metadata.
          </p>
        </div>
        <dl>
          <div>
            <dt>Format</dt>
            <dd>UTF-8 CSV</dd>
          </div>
          <div>
            <dt>Size</dt>
            <dd>{catalogue.limits.maxBytes / 1024 / 1024} MB</dd>
          </div>
          <div>
            <dt>Rows</dt>
            <dd>{byteFormatter.format(catalogue.limits.maxRows)}</dd>
          </div>
          <div>
            <dt>Columns</dt>
            <dd>{catalogue.limits.maxColumns}</dd>
          </div>
          <div>
            <dt>Cell length</dt>
            <dd>
              {byteFormatter.format(catalogue.limits.maxCellCharacters)} chars
            </dd>
          </div>
          <div>
            <dt>Expiry</dt>
            <dd>{catalogue.limits.retentionHours} hours</dd>
          </div>
        </dl>
      </section>

      <section className="data-section" aria-labelledby="target-schema-title">
        <header className="scope-section__heading">
          <div>
            <h2 id="target-schema-title">Published target schemas</h2>
            <p>
              Five canonical v1 contracts; fields stay ordered, typed, and
              versioned.
            </p>
          </div>
          <StatusBadge tone="ready">v1 published</StatusBadge>
        </header>
        <ol className="schema-ledger">
          {catalogue.objects.map((object) => (
            <li key={object.id}>
              <article>
                <header>
                  <div>
                    <span>{object.key}</span>
                    <h3>{object.name}</h3>
                  </div>
                  <span>v{object.version}</span>
                </header>
                <div
                  className="schema-fields"
                  role="region"
                  aria-label={`${object.name} fields`}
                  tabIndex={0}
                >
                  <table>
                    <thead>
                      <tr>
                        <th>Field</th>
                        <th>Type</th>
                        <th>Required</th>
                      </tr>
                    </thead>
                    <tbody>
                      {object.fields.map((field) => (
                        <tr key={field.id}>
                          <td>
                            <strong>{field.label}</strong>
                            <code>{field.key}</code>
                          </td>
                          <td>
                            {field.dataType}
                            {field.referenceObjectKey
                              ? ` → ${field.referenceObjectKey}`
                              : ''}
                          </td>
                          <td>{field.required ? 'Yes' : 'No'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            </li>
          ))}
        </ol>
      </section>

      <section className="data-section" aria-labelledby="fixture-files-title">
        <header className="scope-section__heading">
          <div>
            <h2 id="fixture-files-title">Synthetic source files</h2>
            <p>
              Useful edge cases are explicit; checksums and expiry are visible
              without exposing raw storage paths.
            </p>
          </div>
        </header>
        <ol className="file-ledger">
          {catalogue.files.map((file) => (
            <li key={file.uploadId}>
              <article>
                <header>
                  <div>
                    <span>{file.objectKey}</span>
                    <h3>{file.filename}</h3>
                  </div>
                  <StatusBadge tone="ready">Validated</StatusBadge>
                </header>
                <dl>
                  <div>
                    <dt>Shape</dt>
                    <dd>
                      {file.rows} rows × {file.columns} columns
                    </dd>
                  </div>
                  <div>
                    <dt>Size</dt>
                    <dd>{byteFormatter.format(file.byteSize)} bytes</dd>
                  </div>
                  <div>
                    <dt>Expires</dt>
                    <dd>
                      <time dateTime={file.expiresAt}>
                        {dateFormatter.format(new Date(file.expiresAt))}
                      </time>
                    </dd>
                  </div>
                  <div>
                    <dt>Checksum</dt>
                    <dd>
                      <code title={file.checksum}>
                        {file.checksum.slice(0, 20)}…
                      </code>
                    </dd>
                  </div>
                </dl>
                <p>
                  <strong>Edge case</strong>
                  {file.edgeCase}
                </p>
              </article>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

export default async function DataMigrationPage({
  params,
}: PageProps<'/projects/[projectSlug]/data-migration'>) {
  const { projectSlug } = await params;
  const result = await getPublicDataMigrationCatalogue(projectSlug);
  if (result.status === 'not-found') notFound();
  if (result.status === 'unavailable')
    throw new Error('The data migration catalogue is temporarily unavailable.');
  return (
    <div className="site-frame">
      <GlobalHeader current="projects" />
      <main className="project-frame" id="main-content">
        <ProjectNavigation
          availableItems={[
            'overview',
            'discovery',
            'scope-decisions',
            'data-migration',
            'activity',
          ]}
          basePath={`/projects/${projectSlug}`}
          current="data-migration"
        />
        <article className="project-page data-page">
          <Catalogue catalogue={result.catalogue} />
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
