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
          data-design-contract="launchpath-integration-readiness-wp-4-1"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: Integration readiness is an evidence circuit, not a connectivity checkbox.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: See the critical inventory, identify the missing required check, then inspect deterministic contract scenarios with explicit retry and idempotency evidence.
FIRST VIEWPORT: A readiness cover exposes one of two critical integrations as blocked before the inventory ledger begins.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-4-1-no-roll. Signature interaction: every integration pairs its readiness checklist with the contract fixtures that substantiate it.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
