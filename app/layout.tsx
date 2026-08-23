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
          data-design-contract="launchpath-readiness-engine-wp-5-1"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: A readiness number earns trust only when every point, denominator exception, gate, cap, and changed record is explainable.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Read the final score and 64-to-91 evidence story, reconcile raw score through caps, expand seven weighted dimensions, then inspect four changed records.
FIRST VIEWPORT: The final 91 and its evidence-led change lead directly to the raw/cap/final proof strip.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-5-1-no-roll. Signature interaction: every dimension ships expanded with its supporting records and denominator treatment.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
