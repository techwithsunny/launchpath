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
          data-design-contract="launchpath-audit-ledger-wp-1-3"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: Audit history is a readable evidence chronology, not a database log or an analytics feed.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Establish that history is immutable and synthetic, then read each change through actor, reason, record reference, redacted delta, and correlation.
FIRST VIEWPORT: Juniper's activity title and append-only promise lead directly into the newest evidence record with its accountable actor and before/after change.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-1-3-no-roll. Signature interaction: each event expands horizontally into a ruled change register at wide widths and folds into one readable sequence on narrow screens.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
