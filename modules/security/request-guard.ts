export type MutationRequestMetadata = Readonly<{
  method: string;
  requestOrigin: string;
  origin: string | null;
  secFetchSite: string | null;
}>;

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

export function isTrustedMutationRequest(
  metadata: MutationRequestMetadata,
): boolean {
  if (safeMethods.has(metadata.method.toUpperCase())) return true;
  if (metadata.origin === null) return false;
  let suppliedOrigin: string;
  try {
    suppliedOrigin = new URL(metadata.origin).origin;
  } catch {
    return false;
  }
  if (suppliedOrigin !== metadata.requestOrigin) return false;
  return (
    metadata.secFetchSite === null || metadata.secFetchSite === 'same-origin'
  );
}

export function sandboxCookieName(isProduction: boolean): string {
  return isProduction
    ? '__Host-launchpath_demo_session'
    : 'launchpath_demo_session';
}
