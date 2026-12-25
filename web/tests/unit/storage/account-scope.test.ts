// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { VAULT_OWNER_STORAGE_KEY, VAULT_STORAGE_KEY } from '@/data/auth/multi-account-vault';
import { accountScopedKey, activeAccountId } from '@/data/storage/account-scope';

function setVault(registry: object, owner?: string) {
  if (owner) window.localStorage.setItem(VAULT_OWNER_STORAGE_KEY, owner);
  window.localStorage.setItem(owner ? `${VAULT_STORAGE_KEY}:${owner}` : VAULT_STORAGE_KEY, JSON.stringify(registry));
}

describe('account-scope', () => {
  beforeEach(() => window.localStorage.clear());

  it('tanpa sesi memakai kunci global', () => {
    expect(activeAccountId()).toBe('');
    expect(accountScopedKey('healty_notification_prefs_v1')).toBe('healty_notification_prefs_v1');
  });

  it('membaca vault berpemilik (kunci vault ber-akhiran pemilik)', () => {
    setVault({ activeUserId: 'u-2', accounts: [{}, {}] }, 'owner@mail.test');
    expect(activeAccountId()).toBe('u-2');
    expect(accountScopedKey('k')).toBe('k:u-2');
  });

  it('memindahkan data lama hanya bila satu akun', () => {
    window.localStorage.setItem('k', 'lama');
    setVault({ activeUserId: 'u-1', accounts: [{}] });
    expect(accountScopedKey('k')).toBe('k:u-1');
    expect(window.localStorage.getItem('k:u-1')).toBe('lama');
    expect(window.localStorage.getItem('k')).toBeNull();
  });

  it('tidak menyerahkan data global ke salah satu dari beberapa akun', () => {
    window.localStorage.setItem('k', 'lama');
    setVault({ activeUserId: 'u-1', accounts: [{}, {}] });
    expect(accountScopedKey('k')).toBe('k:u-1');
    expect(window.localStorage.getItem('k:u-1')).toBeNull();
    expect(window.localStorage.getItem('k')).toBe('lama');
  });
});
