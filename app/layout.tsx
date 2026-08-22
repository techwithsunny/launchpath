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
          data-design-contract="launchpath-ledger-wp-1-1"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: Implementation claims need receipts; refuse the generic dashboard hero and lead with an evidence chain.
OWN-WORLD: Warm mineral canvas, ink typography, evergreen controls, fine ledger rules, clipped corners, and compact status marks.
STORY: Understand the evidence-first model, trust its safety boundaries, then enter the project shell or inspect the build.
FIRST VIEWPORT: A two-column opening pairs a large plainspoken promise and primary action with a ruled discovery-to-go-live evidence spine.
FORM: Incumbent-world extension, ranked first for product clarity; seed launchpath-ledger-wp-1-1. Signature interaction: project navigation becomes a focused drawer on narrow screens.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
