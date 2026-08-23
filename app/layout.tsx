import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import '@fontsource-variable/red-hat-display/wght.css';

import './globals.css';

import { GuidedTourDock } from '@/components/tour/guided-tour-dock';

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
    <html data-scroll-behavior="smooth" lang="en">
      <body>
        <template
          data-design-contract="launchpath-portfolio-case-study-wp-6-4"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: A portfolio case study earns trust by connecting every product claim to working evidence, a deliberate trade-off, or an explicitly planned limitation.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Open the live demo or repository, understand the dependency direction and trade-offs, inspect real application captures and test gates, then leave with explicit privacy, limitation, roadmap, and deployment records.
FIRST VIEWPORT: The case-study cover pairs one uncompromising product thesis with direct demo, tour, and GitHub paths plus four proof-of-build facts.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-6-4-no-roll. Signature interaction: architecture, trade-offs, captures, verification, privacy, and deployment read as one ruled build ledger rather than marketing cards.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
        <GuidedTourDock />
      </body>
    </html>
  );
}
