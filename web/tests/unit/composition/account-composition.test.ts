import { describe, expect, it } from 'vitest';
import * as composition from '@/composition/account';
import * as authClient from '@/data/auth/auth-client';
import * as vault from '@/data/auth/multi-account-vault';

const FROM_AUTH_CLIENT = [
  'AccountSessionUnavailableError',
  'buildGoogleOAuthUrl',
  'consumeOAuthNextPath',
  'deletePatientAccount',
  'getAccountLabelFromServer',
  'getCurrentAccountFromServer',
  'removeStoredAccountOnServer',
  'requestPasswordRecovery',
  'sanitizeRelativeRedirectPath',
  'signInWithEmail',
  'signOutPatient',
  'signUpWithEmail',
  'switchActiveAccountOnServer',
  'updateAccountLabelOnServer',
] as const;
const FROM_VAULT = ['MultiAccountVault', 'saveOAuthSessionToVault'] as const;

describe('composition akun', () => {
  it('meneruskan ekspor auth-client yang sama persis', () => {
    for (const name of FROM_AUTH_CLIENT) expect(composition[name], name).toBe(authClient[name]);
  });

  it('meneruskan kelas vault dan helper OAuth yang sama persis (kelas, bukan instance)', () => {
    for (const name of FROM_VAULT) expect(composition[name], name).toBe(vault[name]);
  });

  it('tidak mengekspor nama lain', () => {
    expect(Object.keys(composition).sort()).toEqual([...FROM_AUTH_CLIENT, ...FROM_VAULT].sort());
  });
});
