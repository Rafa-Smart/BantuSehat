import { beforeEach, describe, expect, it } from 'vitest';
import { MultiAccountVault, VAULT_STORAGE_KEY } from '@/data/auth/multi-account-vault';
import type { StoredAccountSession } from '@/domain/entities/multi-account';

describe('MultiAccountVault', () => {
  let mockStorage: Record<string, string>;
  let vault: MultiAccountVault;

  const mockSession: StoredAccountSession = {
    userId: 'user-google-1',
    email: 'dokter.keluarga@gmail.com',
    displayName: 'Dokter Keluarga',
    provider: 'google',
    refreshToken: 'sample-refresh-token',
    lastActiveAt: '2026-11-24T12:00:00.000Z',
  };

  beforeEach(() => {
    mockStorage = {};
    const fakeStorage: Storage = {
      getItem: (key: string) => mockStorage[key] ?? null,
      setItem: (key: string, value: string) => {
        mockStorage[key] = value;
      },
      removeItem: (key: string) => {
        delete mockStorage[key];
      },
      clear: () => {
        mockStorage = {};
      },
      key: () => null,
      length: 0,
    };
    vault = new MultiAccountVault(fakeStorage);
  });

  it('loads empty registry when storage is empty', () => {
    const reg = vault.loadRegistry();
    expect(reg.accounts).toHaveLength(0);
    expect(reg.activeUserId).toBe('');
  });

  it('saves and retrieves active account', () => {
    vault.addAccount(mockSession, true);
    const active = vault.getActiveAccount();
    expect(active?.userId).toBe('user-google-1');
    expect(active?.email).toBe('dokter.keluarga@gmail.com');
  });

  it('removes account from vault and updates storage', () => {
    vault.addAccount(mockSession, true);
    vault.removeAccount('user-google-1');
    expect(vault.getActiveAccount()).toBeNull();
    expect(vault.loadRegistry().accounts).toHaveLength(0);
  });

  it('handles corrupted JSON in storage safely without throwing', () => {
    mockStorage[VAULT_STORAGE_KEY] = '{invalid-json';
    const reg = vault.loadRegistry();
    expect(reg.accounts).toHaveLength(0);
  });
});
