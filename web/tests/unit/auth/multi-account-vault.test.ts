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

  it('mengisolasi akun keluarga per pemilik login utama (akun A tidak bocor ke akun B)', () => {
    vault.setOwner('akun-A');
    vault.addAccount({ ...mockSession, userId: 'akun-A', email: 'a@test.id' }, true);
    vault.addAccount({ ...mockSession, userId: 'keluarga-1', email: 'k1@test.id' }, false);
    vault.addAccount({ ...mockSession, userId: 'keluarga-2', email: 'k2@test.id' }, false);
    expect(vault.loadRegistry().accounts).toHaveLength(3);

    vault.clearOwner();
    vault.setOwner('akun-B');
    expect(vault.loadRegistry().accounts).toHaveLength(0);

    vault.setOwner('akun-A');
    expect(vault.loadRegistry().accounts.map((a) => a.userId)).toEqual([
      'akun-A',
      'keluarga-1',
      'keluarga-2',
    ]);
  });
});
