import type { Metadata } from 'next';
import Link from 'next/link';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';

import { handoverLimits, readHandover } from './read-handover';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Handover',
  robots: { index: false, follow: false },
};

export default async function HandoverPage({
  params,
}: Readonly<{
  params: Promise<{
    workspaceSlug: string;
    projectSlug: string;
    version: string;
  }>;
}>) {
  const address = await params;
  const { value: handover } = await readHandover(address);
  const base = `/workspaces/${address.workspaceSlug}/projects/${address.projectSlug}`;
  const rows = handover.verified ? handover.rows : [];
  const sections = [...new Set(rows.map(({ section }) => section))];

  return (
    <div className="site-frame private-scope-page">
      <GlobalHeader current="workspace" />
      <main className="private-scope handover-version" id="main-content">
        <header className="private-workflow-header">
          <Link href={`${base}/assurance/go-live`}>← Go-live</Link>
          <h1>Handover version {handover.versionNumber}</h1>
          <p>
            Issued on{' '}
            {handover.issuedAt.toISOString().slice(0, 16).replace('T', ' ')}{' '}
            UTC. {handoverLimits}
          </p>
          {handover.verified ? (
            <p className="baseline-action">
              <a
                className="button button--secondary"
                href={`${base}/handover/${handover.versionNumber}/csv`}
              >
                Download CSV
              </a>
            </p>
          ) : (
            <p
              className="workflow-message workflow-message--error"
              role="alert"
            >
              This copy does not match its fingerprint, so it is not shown.
              Issue a new version.
            </p>
          )}
        </header>
        {sections.map((section) => (
          <table key={section}>
            <caption>{section}</caption>
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col">Record</th>
                <th scope="col">Version</th>
              </tr>
            </thead>
            <tbody>
              {rows
                .filter((row) => row.section === section)
                .map((row, index) => (
                  <tr key={index}>
                    <th scope="row">{row.item}</th>
                    <td>{row.value}</td>
                    <td>{row.version}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        ))}
      </main>
      <SiteFooter />
    </div>
  );
}
