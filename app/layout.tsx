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
          data-design-contract="launchpath-go-live-handover-wp-5-4"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: A date is a plan; go-live is an explicit, version-bound record that carries evidence into handover.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Read the deterministic score, inspect its changed evidence, verify the explicit decision and conditions, then carry the same stored versions into print and CSV.
FIRST VIEWPORT: The established readiness ledger leads; its lower decision record visibly separates recommendation, actual cutover, conditions, and rollback from the target date.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-5-4-no-roll. Signature interaction: the handover band turns stored evidence into two visibly fictional, version-bound export paths.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
