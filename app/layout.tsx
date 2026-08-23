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
          data-design-contract="launchpath-disposable-sandbox-wp-6-2"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: Safe experimentation is credible only when its boundary, expiry, trace, and effect on deterministic readiness are impossible to miss.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Choose one of two read-only fictional seeds, create an opaque 24-hour copy, change three bounded release signals, inspect the readiness response and trace, then reset or delete the copy.
FIRST VIEWPORT: A hard-edged sandbox launch panel pairs the 24-hour promise with two explicit source choices and a synthetic-data boundary before any state is created.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-6-2-no-roll. Signature interaction: three operating switches feed one live readiness block while a session trace records every change.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
