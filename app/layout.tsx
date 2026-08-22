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
          data-design-contract="launchpath-reconciliation-approval-wp-3-4"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: Preview approval is a balanced evidence seal, not a button detached from row outcomes.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Balance every input row, inspect the exact versioned evidence and resolved duplicate-domain blocker, then read the immutable simulated decision.
FIRST VIEWPORT: A preview cover and five-part outcome strip make the reconciliation invariant visible before approval evidence.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-3-4-no-roll. Signature interaction: the approval seal remains visibly dependent on exact totals, versions, and reasoned exceptions.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
