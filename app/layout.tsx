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
          data-design-contract="launchpath-evidence-corpus-wp-8-1"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: An implementation copilot can become trustworthy only when approved evidence is canonical, versioned, lineage-preserving, and permission-filtered before retrieval or a model exists.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Approve a bounded source record, normalize it to plain text, version and chunk it with access metadata, supersede or delete it without losing lineage, and prove another workspace receives zero candidates.
FIRST VIEWPORT: The product surface remains unchanged because WP-8.1 creates no copilot claim, prompt box, answer, retrieval, embedding, or model call.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-8-1-no-roll. Signature interaction: source record, document version, chunk, scope, permission tags, timestamp, and deep link remain one inspectable evidence chain.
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
