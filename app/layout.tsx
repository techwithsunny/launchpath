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
          data-design-contract="launchpath-training-adoption-wp-5-3"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: Training proves preparation; adoption proves changed behaviour. Their evidence and mathematics never collapse into one progress number.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Compare training completion with separately defined adoption outcomes, audit two cohort sessions, reconcile four requirement links, then read five sourced sample trends.
FIRST VIEWPORT: A split evidence cover contrasts 83% training completion against five independently defined adoption outcomes before either ledger begins.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-5-3-no-roll. Signature interaction: the split cover keeps preparation evidence and behavioural outcome evidence physically and mathematically distinct.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
