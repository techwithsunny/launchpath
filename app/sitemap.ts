import type { MetadataRoute } from 'next';

import { resolveSiteUrl } from '../modules/release/site-url';

const routes = [
  '/',
  '/projects',
  '/projects/juniper-metrics',
  '/projects/juniper-metrics/discovery',
  '/projects/juniper-metrics/discovery/process',
  '/projects/juniper-metrics/scope-decisions',
  '/projects/juniper-metrics/scope-decisions/decisions',
  '/projects/juniper-metrics/data-migration',
  '/projects/juniper-metrics/data-migration/mappings',
  '/projects/juniper-metrics/data-migration/validation',
  '/projects/juniper-metrics/data-migration/reconciliation',
  '/projects/juniper-metrics/integrations',
  '/projects/juniper-metrics/uat',
  '/projects/juniper-metrics/uat/defects',
  '/projects/juniper-metrics/uat/sign-off',
  '/projects/juniper-metrics/go-live',
  '/projects/juniper-metrics/go-live/handover',
  '/projects/juniper-metrics/training-adoption',
  '/projects/juniper-metrics/plan',
  '/projects/juniper-metrics/activity',
  '/projects/northstar-freight',
  '/projects/northstar-freight/activity',
  '/sandbox',
  '/tour',
  '/about',
  '/about/interface',
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const site = resolveSiteUrl();
  return routes.map((route) => ({
    url: new URL(route, site).toString(),
    changeFrequency:
      route === '/' || route === '/projects' ? 'weekly' : 'monthly',
    priority: route === '/' ? 1 : route === '/projects' ? 0.9 : 0.7,
  }));
}
