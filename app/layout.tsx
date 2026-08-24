import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import '@fontsource-variable/red-hat-display/wght.css';

import './globals.css';

import { GuidedTourDock } from '@/components/tour/guided-tour-dock';
import { resolveSiteUrl } from '@/modules/release/site-url';

export const metadata: Metadata = {
  metadataBase: resolveSiteUrl(),
  applicationName: 'LaunchPath',
  title: {
    default: 'LaunchPath — implementation evidence, connected',
    template: '%s · LaunchPath',
  },
  description:
    'A SaaS implementation control tower for traceable requirements, evidence-led delivery, and explainable go-live readiness.',
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    title: 'LaunchPath — implementation evidence, connected',
    description:
      'Traceable implementation evidence, fictional demo projects, and deterministic go-live readiness.',
    siteName: 'LaunchPath',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'LaunchPath — implementation evidence, connected',
    description:
      'Traceable implementation evidence and deterministic go-live readiness.',
  },
};

type RootLayoutProps = Readonly<{
  children: ReactNode;
}>;

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html data-scroll-behavior="smooth" lang="en">
      <body>
        <template
          data-design-contract="launchpath-prompt-book-8ff31181"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: Every implementation claim is a cue that waits for proof; this replaces the familiar SaaS hero and card parade with one inspectable launch sequence.
OWN-WORLD: Midnight prompt-book chrome, white working spreads, coral actions, yellow cue tabs, cobalt decisions, direct numbering, and carbon-copy evidence records.
STORY: A portfolio reviewer advances from discovery through approval, sees what changed at every cue, then opens the complete fictional rollout or its build record.
FIRST VIEWPORT: A narrow cue index, a plainspoken promise, and a large active-proof spread share one screen; the primary review action stays attached to the current evidence.
FORM: Stage-manager prompt book, grounded direction 7; seed 8ff31181. Signature interaction: changing a cue updates its claim, evidence, state, and exact route without hiding the full sequence.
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
