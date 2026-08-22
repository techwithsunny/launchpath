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
          data-design-contract="launchpath-discovery-dossier-wp-2-1"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: Discovery is an evidence dossier that makes the path from confirmed answer to testable requirement explicit.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Establish the questionnaire version and read-only contract, inspect response history and clarifications, then follow confirmed sources into owned acceptance criteria and coverage gaps.
FIRST VIEWPORT: Juniper's discovery title, versioned confirmation state, and evidence counts lead directly into the response register.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-2-1-no-roll. Signature interaction: source backlinks bind the lower requirement ledger to exact response records without a dashboard detour.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
