export function resolveSiteUrl(
  environment: NodeJS.ProcessEnv = process.env,
): URL {
  const configured = environment.NEXT_PUBLIC_SITE_URL;
  if (!configured) return new URL('http://localhost:3000');
  const url = new URL(configured);
  if (
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  )
    throw new Error(
      'NEXT_PUBLIC_SITE_URL must be an origin without credentials, path, query, or fragment.',
    );
  if (environment.VERCEL_ENV === 'production' && url.protocol !== 'https:')
    throw new Error('Production NEXT_PUBLIC_SITE_URL must use HTTPS.');
  if (!['http:', 'https:'].includes(url.protocol))
    throw new Error('NEXT_PUBLIC_SITE_URL must use HTTP or HTTPS.');
  return url;
}
