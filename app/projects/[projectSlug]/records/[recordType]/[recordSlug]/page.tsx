import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { ProjectNavigation } from '@/components/shell/project-navigation';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { juniperMetricsSeed } from '@/fixtures/juniper-metrics';
import { northstarFreightSeed } from '@/fixtures/northstar-freight';
import { buildPublicProjectRecords } from '@/modules/projects/public-records';

import { getPublicProjectRecord } from './data';

export function generateStaticParams() {
  return [juniperMetricsSeed, northstarFreightSeed].flatMap((seed) =>
    buildPublicProjectRecords(seed).map((record) => ({
      projectSlug: seed.project.slug,
      recordType: record.type,
      recordSlug: record.slug,
    })),
  );
}

export async function generateMetadata({
  params,
}: PageProps<'/projects/[projectSlug]/records/[recordType]/[recordSlug]'>): Promise<Metadata> {
  const { projectSlug, recordType, recordSlug } = await params;
  const record = await getPublicProjectRecord(
    projectSlug,
    recordType,
    recordSlug,
  );
  return { title: record?.title ?? 'Record not found' };
}

function recordTone(status: string): StatusTone {
  if (status === 'blocked') return 'blocked';
  if (status === 'complete' || status === 'done') return 'ready';
  if (status === 'at-risk' || status === 'mitigating') return 'risk';
  if (status === 'in-progress' || status === 'on-track') return 'progress';
  return 'planned';
}

export default async function PublicProjectRecordPage({
  params,
}: PageProps<'/projects/[projectSlug]/records/[recordType]/[recordSlug]'>) {
  const { projectSlug, recordType, recordSlug } = await params;
  const record = await getPublicProjectRecord(
    projectSlug,
    recordType,
    recordSlug,
  );
  if (record === null) notFound();

  return (
    <div className="site-frame">
      <GlobalHeader current="projects" />
      <main className="project-frame" id="main-content">
        <ProjectNavigation
          availableItems={
            projectSlug === 'northstar-freight'
              ? ['overview', 'activity']
              : [
                  'overview',
                  'discovery',
                  'scope-decisions',
                  'data-migration',
                  'activity',
                ]
          }
          basePath={`/projects/${projectSlug}`}
          current="activity"
        />
        <article className="project-page public-record-page">
          <header className="public-record-cover">
            <div>
              <Link href={`/projects/${projectSlug}/activity`}>
                Return to activity
              </Link>
              <h1>{record.title}</h1>
              <p>{record.description}</p>
            </div>
            <StatusBadge tone={recordTone(record.status)}>
              {record.status.split('-').join(' ')}
            </StatusBadge>
          </header>
          <dl className="public-record-facts">
            {record.facts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
          <aside className="audit-safety-note">
            <strong>Canonical public record</strong>
            <p>
              This visibly fictional record is read-only. The public URL uses a
              descriptive reference and does not expose its database identifier.
            </p>
          </aside>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
