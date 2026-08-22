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
          data-design-contract="launchpath-mapping-editor-wp-3-2"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: Mapping is an inspectable field ledger, not an opaque transformation pipeline.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Select a versioned mapping set, inspect every source-to-target rule, and compare a bounded synthetic preview before any run.
FIRST VIEWPORT: The migration catalogue title and safety facts lead into a ruled mapping-set register with one expanded source-to-target explanation.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-3-2-no-roll. Signature interaction: every target field exposes its source and deterministic transform beside the preview.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
