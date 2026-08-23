import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'LaunchPath implementation control tower',
    short_name: 'LaunchPath',
    description:
      'Traceable implementation evidence and deterministic go-live readiness.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f2efe8',
    theme_color: '#0d654f',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
