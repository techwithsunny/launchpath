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
          data-design-contract="launchpath-process-folio-wp-2-2"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: Process mapping is an ordered evidence comparison, not a canvas that hides meaning behind drag-and-drop.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Establish the confirmed process version, compare current pain against future design in logical order, then follow the requirements that justify each stage.
FIRST VIEWPORT: The lead-to-renewal title and version contract lead into a view switcher and the opening positions of both process lanes.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-2-2-no-roll. Signature interaction: two ordered process lanes share one ruled stage grammar and preserve semantic order as they stack.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
