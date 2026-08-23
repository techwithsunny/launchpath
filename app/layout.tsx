import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import '@fontsource-variable/red-hat-display/wght.css';

import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'LaunchPath — implementation evidence, connected',
    template: '%s · LaunchPath',
  },
  description:
    'A SaaS implementation control tower for traceable requirements, evidence-led delivery, and explainable go-live readiness.',
};

type RootLayoutProps = Readonly<{
  children: ReactNode;
}>;

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en">
      <body>
        <template
          data-design-contract="launchpath-delivery-plan-wp-5-2"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: Delivery status is a consequence of dated, owned, dependency-linked records—not a label selected for the presentation.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Read the operating rollups, follow the derived milestone line through dependencies, inspect tasks by workstream, then audit risk triggers and response plans.
FIRST VIEWPORT: The record-derived status thesis and overdue/critical rollups lead directly into the six-step milestone line.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-5-2-no-roll. Signature interaction: the milestone line exposes target, forecast, actual, owner, dependency, and derived status together.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
