import type { Metadata } from 'next';
import Link from 'next/link';

import { GlobalHeader, SiteFooter } from '@/components/shell/global-header';
import { DialogDemo, DrawerDemo, Tabs } from '@/components/ui/interactive';
import {
  DataTable,
  EmptyState,
  ErrorSummary,
  ErrorState,
  Field,
  PageHeading,
  Panel,
} from '@/components/ui/primitives';
import { StatusBadge } from '@/components/ui/status-badge';

export const metadata: Metadata = {
  title: 'Interface foundations',
  description:
    'Accessible component foundations for the LaunchPath project workspace.',
};

export default function InterfacePage() {
  return (
    <div className="site-frame">
      <GlobalHeader current="about" />
      <main className="component-room" id="main-content">
        <PageHeading
          actions={
            <Link className="text-link" href="/about">
              Back to build record <span aria-hidden="true">→</span>
            </Link>
          }
          description="The shared vocabulary for calm, evidence-led project pages. Every example below is functional and keyboard reachable."
          meta={<span>WP-1.1 · Design foundations</span>}
          title="Component room"
        />

        <section className="component-section" aria-labelledby="status-title">
          <h2 id="status-title">Status language</h2>
          <p>Shape and text repeat every semantic colour.</p>
          <div className="badge-row">
            <StatusBadge tone="ready">Ready</StatusBadge>
            <StatusBadge tone="risk">At risk</StatusBadge>
            <StatusBadge tone="blocked">Blocked</StatusBadge>
            <StatusBadge tone="decision">Needs decision</StatusBadge>
            <StatusBadge tone="planned">Planned</StatusBadge>
          </div>
        </section>

        <section className="component-section" aria-labelledby="tabs-title">
          <h2 id="tabs-title">Tabs and panels</h2>
          <Tabs
            label="Evidence views"
            tabs={[
              {
                id: 'summary',
                label: 'Summary',
                content: (
                  <Panel title="Decision summary">
                    <p className="measure-copy">
                      Tabs use arrow keys, Home, and End. The visible panel is
                      reachable without adding interaction where plain links
                      would be clearer.
                    </p>
                  </Panel>
                ),
              },
              {
                id: 'evidence',
                label: 'Evidence',
                content: (
                  <Panel title="Linked evidence">
                    <p className="measure-copy">
                      Supporting records will remain close to the decision they
                      prove.
                    </p>
                  </Panel>
                ),
              },
              {
                id: 'history',
                label: 'History',
                content: (
                  <Panel title="Change history">
                    <p className="measure-copy">
                      Append-only events preserve who changed what, when, and
                      why.
                    </p>
                  </Panel>
                ),
              },
            ]}
          />
        </section>

        <section
          className="component-section two-up"
          aria-labelledby="form-title"
        >
          <div>
            <h2 id="form-title">Forms</h2>
            <form className="example-form">
              <ErrorSummary
                errors={[
                  {
                    fieldId: 'decision-reason',
                    label: 'Reason',
                    message: 'A reason is required for this transition.',
                  },
                ]}
                title="1 issue needs attention"
              />
              <Field
                id="decision-owner"
                label="Decision owner"
                hint="Use the accountable project role."
              >
                <input
                  aria-describedby="decision-owner-help"
                  id="decision-owner"
                  name="decision-owner"
                  placeholder="e.g. Customer project lead"
                />
              </Field>
              <Field
                id="decision-reason"
                label="Reason"
                error="A reason is required for this transition."
              >
                <textarea
                  aria-describedby="decision-reason-help"
                  aria-invalid="true"
                  id="decision-reason"
                  name="decision-reason"
                  rows={4}
                />
              </Field>
            </form>
          </div>
          <div>
            <h2>Dialogs and drawers</h2>
            <p className="measure-copy">
              Native dialog behaviour supplies focus containment, escape
              dismissal, and a real modal boundary.
            </p>
            <div className="button-stack">
              <DialogDemo />
              <DrawerDemo />
            </div>
          </div>
        </section>

        <section className="component-section" aria-labelledby="table-title">
          <h2 id="table-title">Comparison table</h2>
          <DataTable
            caption="Example implementation controls"
            headers={['Control', 'Owner', 'Evidence', 'State']}
            rows={[
              [
                'Migration reconciliation',
                'Data lead',
                'Balanced result',
                <StatusBadge key="ready" tone="ready">
                  Ready
                </StatusBadge>,
              ],
              [
                'Executive sign-off',
                'Sponsor',
                'Approval event',
                <StatusBadge key="decision" tone="decision">
                  Needs decision
                </StatusBadge>,
              ],
              [
                'Webhook retry test',
                'Solutions engineer',
                'Failed fixture',
                <StatusBadge key="risk" tone="risk">
                  At risk
                </StatusBadge>,
              ],
            ]}
          />
        </section>

        <section
          className="component-section state-grid"
          aria-labelledby="states-title"
        >
          <h2 className="visually-hidden" id="states-title">
            Empty and error states
          </h2>
          <EmptyState
            title="No evidence attached"
            description="Say what is absent, why it matters, and the next safe action."
          />
          <ErrorState
            title="Evidence unavailable"
            description="The page keeps the known record visible and explains what can be retried."
          />
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
