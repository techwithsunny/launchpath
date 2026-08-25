import { describe, expect, it } from 'vitest';

import { readAuthConfiguration } from '../../adapters/auth/configuration';
import {
  applicationPrincipalId,
  safeReturnPath,
} from '../../domain/authentication';

describe('authentication boundary', () => {
  it('keeps provider subjects in an application-owned principal namespace', () => {
    expect(applicationPrincipalId(' user_123 ')).toBe('auth:user_123');
    expect(() => applicationPrincipalId('   ')).toThrow();
  });

  it('accepts only local return paths', () => {
    expect(safeReturnPath('/workspaces/example')).toBe('/workspaces/example');
    expect(safeReturnPath('https://attacker.example')).toBe('/workspaces');
    expect(safeReturnPath('//attacker.example')).toBe('/workspaces');
    expect(safeReturnPath('/\\attacker.example')).toBe('/workspaces');
    expect(safeReturnPath(undefined)).toBe('/workspaces');
  });

  it('fails partial or weak provider configuration closed', () => {
    expect(
      readAuthConfiguration({ NODE_ENV: 'test' } satisfies NodeJS.ProcessEnv),
    ).toBeNull();
    expect(() =>
      readAuthConfiguration({
        NODE_ENV: 'test',
        BETTER_AUTH_SECRET: 'fictional-secret-that-is-at-least-32-characters',
      } satisfies NodeJS.ProcessEnv),
    ).toThrow();
    expect(() =>
      readAuthConfiguration({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://local:local@localhost:5432/launchpath',
        BETTER_AUTH_URL: 'https://launchpath.example',
        BETTER_AUTH_SECRET: 'too-short',
      } satisfies NodeJS.ProcessEnv),
    ).toThrow();
    expect(
      readAuthConfiguration({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://local:local@localhost:5432/launchpath',
        BETTER_AUTH_URL: 'https://launchpath.example',
        BETTER_AUTH_SECRET: 'fictional-secret-that-is-at-least-32-characters',
      } satisfies NodeJS.ProcessEnv),
    ).toEqual({
      baseUrl: 'https://launchpath.example',
      databaseUrl: 'postgresql://local:local@localhost:5432/launchpath',
      secret: 'fictional-secret-that-is-at-least-32-characters',
    });
  });
});
