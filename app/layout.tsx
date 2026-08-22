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
          data-design-contract="launchpath-configuration-decision-register-wp-2-4"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: Scope is an immutable baseline book, not a mutable checklist whose history disappears.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Establish the published version and immutability contract, inspect owned scope and requirement coverage, then read the approval that bridged prior and current baselines.
FIRST VIEWPORT: The scope baseline title and immutable v2 facts register lead into the scope/decision switcher and coverage strip.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-2-3-no-roll. Signature interaction: each approved change visibly bridges two retained baseline versions.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
