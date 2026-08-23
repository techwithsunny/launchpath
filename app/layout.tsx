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
          data-design-contract="launchpath-guided-implementation-tour-wp-6-3"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: A useful product tour teaches one decision through evidence and then gets out of the operator's way.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Orient in a healthy rollout, follow one requirement, interrogate migration reconciliation, confront Northstar's capped score, and close on its source-record trace.
FIRST VIEWPORT: A numbered five-row itinerary exposes the entire route and its product reasoning before the reviewer opts in.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-6-3-no-roll. Signature interaction: a compact, resumable evidence dock follows five real application routes without spotlighting, trapping focus, or hijacking navigation.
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
