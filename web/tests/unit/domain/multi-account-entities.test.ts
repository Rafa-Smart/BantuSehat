import { describe, expect, it } from 'vitest';
import {
  type MultiAccountRegistry,
  type StoredAccountSession,
  createAccountRegistry,
  upsertAccountInRegistry,
  removeAccountFromRegistry,
  MAX_VAULT_ACCOUNTS,
} from '@/domain/entities/multi-account';

describe('MultiAccount Domain Entities', () => {
  const dummyAccount1: StoredAccountSession = {
    userId: 'uuid-user-1',
    email: 'budi.santoso@gmail.com',
    displayName: 'Budi Santoso',
    avatarUrl: 'https://lh3.googleusercontent.com/a/test-1',
    provider: 'google',
    refreshToken: 'ref-token-1',
    lastActiveAt: '2026-11-24T10:00:00.000Z',
  };

  const dummyAccount2: StoredAccountSession = {
    userId: 'uuid-user-2',
    email: 'siti.aminah@gmail.com',
    displayName: 'Siti Aminah',
    provider: 'google',
    refreshToken: 'ref-token-2',
    lastActiveAt: '2026-11-24T10:05:00.000Z',
  };

  it('initializes an empty registry correctly', () => {
    const reg = createAccountRegistry();
    expect(reg.activeUserId).toBe('');
    expect(reg.accounts).toHaveLength(0);
  });

  it('upserts a new account and sets it active', () => {
    const reg = createAccountRegistry();
    const updated = upsertAccountInRegistry(reg, dummyAccount1, true);
    expect(updated.activeUserId).toBe('uuid-user-1');
    expect(updated.accounts).toHaveLength(1);
    expect(updated.accounts[0]?.email).toBe('budi.santoso@gmail.com');
  });

  it('updates an existing account without duplicating entry', () => {
    let reg = createAccountRegistry();
    reg = upsertAccountInRegistry(reg, dummyAccount1, true);
    const updatedAcc = { ...dummyAccount1, displayName: 'Budi Santoso Sp.A' };
    reg = upsertAccountInRegistry(reg, updatedAcc, false);

    expect(reg.accounts).toHaveLength(1);
    expect(reg.accounts[0]?.displayName).toBe('Budi Santoso Sp.A');
  });

  it('caps accounts to MAX_VAULT_ACCOUNTS (5) removing oldest active', () => {
    let reg = createAccountRegistry();
    for (let i = 1; i <= 6; i++) {
      reg = upsertAccountInRegistry(
        reg,
        {
          userId: `uuid-${i}`,
          email: `user${i}@gmail.com`,
          displayName: `User ${i}`,
          provider: 'google',
          refreshToken: `token-${i}`,
          lastActiveAt: new Date(2026, 10, i).toISOString(),
        },
        true,
      );
    }
    expect(reg.accounts.length).toBeLessThanOrEqual(MAX_VAULT_ACCOUNTS);
    expect(reg.accounts.length).toBe(5);
    // Oldest uuid-1 should have been evicted
    expect(reg.accounts.some((a) => a.userId === 'uuid-1')).toBe(false);
  });

  it('removes account and switches activeUserId if removed was active', () => {
    let reg = createAccountRegistry();
    reg = upsertAccountInRegistry(reg, dummyAccount1, true);
    reg = upsertAccountInRegistry(reg, dummyAccount2, false);

    const afterRemove = removeAccountFromRegistry(reg, 'uuid-user-1');
    expect(afterRemove.accounts).toHaveLength(1);
    expect(afterRemove.activeUserId).toBe('uuid-user-2');
  });
});
