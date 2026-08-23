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
          data-design-contract="launchpath-observability-operations-wp-7-3"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: A dependable implementation room tells operators which boundary failed, links every operation with a safe correlation, and proves recovery before it accepts consequential data.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Follow a synthetic visitor from landing to project to deterministic readiness, then inspect app, database, storage, and worker health without exposing record contents.
FIRST VIEWPORT: The visible application remains the same calm evidence room; operational proof lives at health, trace, metric, workflow, and runbook boundaries.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-7-3-no-roll. Signature interaction: a correlation follows each request while component checks and recovery exercises turn runtime state into bounded evidence.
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
