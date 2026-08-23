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
          data-design-contract="launchpath-defects-retests-wp-4-3"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: Defect closure is a chain of evidence, not a state label set by intent.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Confirm the S1 gate, inspect owned defect evidence and fix targets, then follow immutable failed/passed retests or an approved known-issue exception.
FIRST VIEWPORT: The evidence-led closure thesis and clear S1 gate lead directly to the two-record defect register.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-4-3-no-roll. Signature interaction: a failed retest remains beside the later passing event that earned closure.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
