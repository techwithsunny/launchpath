import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { StatusBadge } from '@/components/ui/status-badge';
import { mappingRuleLabel } from '@/fixtures/juniper-mappings';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import type { DataMigrationCatalogue } from '@/modules/data-migration/catalogue';

import { getPublicDataMigrationCatalogue } from '../data';

export const metadata: Metadata = {
  title: 'Juniper Metrics mapping editor',
  description: 'A versioned, deterministic source-to-target mapping ledger.',
};

export function generateStaticParams() {
  return [{ projectSlug: juniperMetricsSeed.project.slug }];
}

function sourceLabel(
  rule: DataMigrationCatalogue['mappingSets'][number]['mappings'][number]['rules'][number],
) {
  if (rule.kind === 'fixed') return `“${rule.value}”`;
  if (rule.kind === 'concatenate') return rule.sources.join(' + ');
  return rule.source;
}

export default async function MappingEditorPage({
  params,
}: PageProps<'/projects/[projectSlug]/data-migration/mappings'>) {
  const { projectSlug } = await params;
  const result = await getPublicDataMigrationCatalogue(projectSlug);
  if (result.status === 'not-found') notFound();
  if (result.status === 'unavailable')
    throw new Error('The mapping editor is unavailable.');
  const catalogue = result.catalogue;
  const active = catalogue.mappingSets[0];
  if (!active) throw new Error('No published mapping set is available.');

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
        <article className="project-page data-page mapping-editor-page">
          <header className="mapping-cover">
            <div>
              <Link href={`/projects/${projectSlug}/data-migration`}>
                Data migration catalogue
              </Link>
              <span>Deterministic transform workspace</span>
              <h1>Every target field explains itself.</h1>
              <p>
                Inspect a versioned source-to-target rule, then verify the same
                bounded synthetic input produces the same preview output.
              </p>
              <p className="fictional-notice">{catalogue.fictionalNotice}</p>
            </div>
            <dl>
              <div>
                <dt>Mapping sets</dt>
                <dd>{catalogue.mappingSets.length}</dd>
              </div>
              <div>
                <dt>Preview limit</dt>
                <dd>20 rows</dd>
              </div>
              <div>
                <dt>Composition</dt>
                <dd>
                  <StatusBadge tone="ready">Valid</StatusBadge>
                </dd>
              </div>
            </dl>
          </header>

          <section
            className="data-section mapping-workbench"
            aria-labelledby="mapping-editor-title"
          >
            <header className="scope-section__heading">
              <div>
                <h2 id="mapping-editor-title">Versioned mapping editor</h2>
                <p>
                  Five published sets cover direct, normalising, composite,
                  enum, and lookup transforms.
                </p>
              </div>
              <StatusBadge tone="progress">Published v1</StatusBadge>
            </header>
            <div className="mapping-layout">
              <ol className="mapping-index" aria-label="Mapping sets">
                {catalogue.mappingSets.map((set, index) => (
                  <li data-selected={index === 0 ? '' : undefined} key={set.id}>
                    <span>{set.objectKey}</span>
                    <strong>v{set.version}</strong>
                    <small>{set.mappings.length} target fields</small>
                  </li>
                ))}
              </ol>
              <article className="mapping-sheet">
                <header>
                  <div>
                    <span>
                      {active.objectKey} · mapping set v{active.version}
                    </span>
                    <h3>Source-to-target rule ledger</h3>
                  </div>
                  <StatusBadge tone="ready">Valid composition</StatusBadge>
                </header>
                <div
                  className="mapping-table"
                  role="region"
                  aria-label="Organisation mapping rules"
                  tabIndex={0}
                >
                  <table>
                    <thead>
                      <tr>
                        <th>Source</th>
                        <th>Transform</th>
                        <th>Target</th>
                      </tr>
                    </thead>
                    <tbody>
                      {active.mappings.map((mapping) => {
                        const rule = mapping.rules[0];
                        if (!rule) return null;
                        return (
                          <tr key={mapping.target}>
                            <td>
                              <code>{sourceLabel(rule)}</code>
                            </td>
                            <td>
                              <strong>{mappingRuleLabel(rule.kind)}</strong>
                              <small>
                                {rule.kind === 'lookup'
                                  ? `${Object.keys(rule.table).length} synthetic values`
                                  : 'Deterministic'}
                              </small>
                            </td>
                            <td>
                              <code>{mapping.target}</code>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="mapping-preview">
                  <div>
                    <span>Bounded preview · 1 of max 20 rows</span>
                    <h4>Same input + v1 = same output</h4>
                  </div>
                  <dl>
                    {Object.entries(catalogue.preview.output).map(
                      ([field, value]) => (
                        <div key={field}>
                          <dt>{field}</dt>
                          <dd>{value}</dd>
                        </div>
                      ),
                    )}
                  </dl>
                </div>
              </article>
            </div>
            <p className="mapping-editor-link">
              <Link href={`/projects/${projectSlug}/data-migration/validation`}>
                Inspect the validation workbench →
              </Link>
            </p>
          </section>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
