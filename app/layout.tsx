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
          data-design-contract="launchpath-northstar-complex-seed-wp-6-1"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: A healthy-looking average cannot clear a critical gate; the risky rollout makes every cap and underlying record visible.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Choose the second fictional rollout, confront the 81 raw result capped at 59, then trace missing IDs, a failed webhook, an open S1, incomplete sign-off, and low training to bounded source records.
FIRST VIEWPORT: Northstar enters through the shared project room, but a dark evidence register immediately pits the raw 81 against the final 59 and four named operating gates.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-6-1-no-roll. Signature interaction: six module records form a single at-risk evidence strip where each visible number carries its proof.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
