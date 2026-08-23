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
          data-design-contract="launchpath-accessibility-performance-wp-7-2"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: Implementation evidence is trustworthy only when it remains readable, operable, and fast without relying on pointer precision, colour alone, motion, or a wide viewport.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Enter from any primary route, navigate by keyboard or touch, recover from a form error, inspect dense evidence at narrow width or high zoom, and complete the same task without horizontal page overflow.
FIRST VIEWPORT: The existing evidence-led hierarchy stays intact while stronger quiet text, visible focus, and 44-pixel controls make its meaning robust.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-7-2-no-roll. Signature interaction: tabs, dialogs, drawers, error summaries, guided navigation, and dense project records remain one coherent keyboard journey.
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
