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
          data-design-contract="launchpath-sign-off-wp-4-4"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: Acceptance is an explicit, versioned human statement—not a status inferred from passing evidence or elapsed time.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Confirm the configured roles and current scope version, inspect each explicit statement, then audit the retained superseding sequence.
FIRST VIEWPORT: The explicit-acceptance thesis and complete gate lead into the policy strip and two required signer records.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-4-4-no-roll. Signature interaction: the invalidated customer signature remains visible beside its superseding event and re-signature.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
