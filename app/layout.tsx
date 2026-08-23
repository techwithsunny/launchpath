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
          data-design-contract="launchpath-public-release-wp-7-4"
          dangerouslySetInnerHTML={{
            __html: `<!--
THESIS: A public portfolio release earns trust when its source commit, deploy boundary, metadata, operational checks, limitations, and rollback path agree.
OWN-WORLD: Mineral canvas, paper records, evergreen controls, dark ledger rules, clipped corners, and compact marked status labels.
STORY: Arrive from search or a shared preview, explore either fictional seed without authentication, inspect the deployment commit, and verify that a release can be promoted or rolled back without obscuring what is still planned.
FIRST VIEWPORT: Product title, description, canonical origin, icon, and social image introduce the same evidence-led world before the application shell appears.
FORM: Precise incumbent-world extension; seed incumbent-extension-wp-7-4-no-roll. Signature interaction: repository commit, deployment URL, health response, public smoke journey, and release record resolve to one reviewed candidate.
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
