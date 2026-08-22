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
          data-design-contract="launchpath-project-cover-wp-1-2"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: A project overview is a cover sheet for action and evidence, not a dashboard of disconnected metrics.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Grasp Juniper's objective and trajectory, confront the active blocker, then review decisions, customer actions, milestones, and recent evidence.
FIRST VIEWPORT: Project identity and objective share a ruled register with phase, target, owner, and an honest readiness placeholder; the blocker and action queues follow immediately.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-1-2-no-roll. Signature interaction: project navigation becomes a focused drawer on narrow screens.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
-->`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
