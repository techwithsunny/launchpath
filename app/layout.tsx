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
          data-design-contract="launchpath-validation-workbench-wp-3-3"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: Validation is a reproducible issue register, not a one-time error dump.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Read the bounded execution facts, reconcile severity totals, then inspect safe row previews with dispositions and their rule links.
FIRST VIEWPORT: A validation-run cover and four-part severity strip establish the reproducible counts before the issue ledger begins.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-3-3-no-roll. Signature interaction: each issue ties a safe preview and disposition back to its deterministic validator and mapping version.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
