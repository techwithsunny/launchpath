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
          data-design-contract="launchpath-uat-coverage-wp-4-2"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: UAT is a requirement coverage ledger, not an untraceable pass-rate summary.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Reconcile the 18-case suite to requirement coverage, read current immutable result totals, then inspect owned cases and expected outcomes.
FIRST VIEWPORT: The 18-case cover and four-part run strip lead directly to requirement coverage that sums back to the suite.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-4-2-no-roll. Signature interaction: coverage counts and case records expose the same requirement links in both directions.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
