import { principalId, type PrincipalId } from './contracts';

export type AuthenticationMethod = 'password' | 'social' | 'unknown';

export type AuthenticatedPrincipal = Readonly<{
  principalId: PrincipalId;
  providerSubject: string;
  displayName: string;
  email: string;
  method: AuthenticationMethod;
}>;

export type ApplicationSession = Readonly<{
  principal: AuthenticatedPrincipal;
  sessionId: string;
}>;

export type SessionResolution =
  | Readonly<{ state: 'authenticated'; session: ApplicationSession }>
  | Readonly<{ state: 'anonymous' }>
  | Readonly<{ state: 'unconfigured' }>
  | Readonly<{ state: 'unavailable' }>;

export function applicationPrincipalId(providerSubject: string): PrincipalId {
  const subject = providerSubject.trim();
  if (subject.length === 0) {
    throw new TypeError('Provider subject must not be empty.');
  }
  return principalId(`auth:${subject}`);
}

export function safeReturnPath(value: string | undefined): string {
  if (
    value === undefined ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\')
  ) {
    return '/workspaces';
  }

  return value;
}
