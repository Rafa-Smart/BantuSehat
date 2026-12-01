import {
  createAccountRegistry,
  removeAccountFromRegistry,
  upsertAccountInRegistry,
  type MultiAccountRegistry,
  type StoredAccountSession,
} from '@/domain/entities/multi-account';

export const VAULT_STORAGE_KEY = 'healty_multi_account_vault_v1';
export const VAULT_OWNER_STORAGE_KEY = 'healty_vault_owner_v1';

function resolveDefaultStorage(): Storage | null {
  if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
    return null;
  }
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export class MultiAccountVault {
  private readonly storage: Storage | null;

  constructor(storage?: Storage | null) {
    this.storage = storage === undefined ? resolveDefaultStorage() : storage;
  }

  getOwner(): string | null {
    if (!this.storage) return null;
    try {
      const owner = this.storage.getItem(VAULT_OWNER_STORAGE_KEY)?.trim();
      return owner || null;
    } catch {
      return null;
    }
  }

  setOwner(ownerUserId: string): void {
    if (!this.storage) return;
    const normalized = ownerUserId.trim();
    if (!normalized) return;
    try {
      this.storage.setItem(VAULT_OWNER_STORAGE_KEY, normalized);
    } catch {
      // Abaikan jika localStorage diblokir.
    }
  }

  clearOwner(): void {
    if (!this.storage) return;
    try {
      this.storage.removeItem(VAULT_OWNER_STORAGE_KEY);
    } catch {
      // Abaikan jika localStorage diblokir.
    }
  }

  private resolveStorageKey(): string {
    const owner = this.getOwner();
    return owner ? `${VAULT_STORAGE_KEY}:${owner}` : VAULT_STORAGE_KEY;
  }

  loadRegistry(): MultiAccountRegistry {
    if (!this.storage) {
      return createAccountRegistry();
    }
    try {
      const key = this.resolveStorageKey();
      const raw = this.storage.getItem(key);
      if (!raw) return createAccountRegistry();
      const parsed = JSON.parse(raw) as Partial<MultiAccountRegistry>;
      if (!parsed || !Array.isArray(parsed.accounts)) {
        return createAccountRegistry();
      }
      const accounts = parsed.accounts
        .filter((account): account is StoredAccountSession => Boolean(account && typeof account === 'object' && typeof account.userId === 'string'))
        .map((account) => ({
          userId: account.userId,
          email: typeof account.email === 'string' ? account.email : '',
          displayName: typeof account.displayName === 'string' ? account.displayName : 'Pasien',
          ...(typeof account.nickname === 'string' ? { nickname: account.nickname } : {}),
          ...(typeof account.avatarUrl === 'string' ? { avatarUrl: account.avatarUrl } : {}),
          provider: account.provider === 'email' ? 'email' as const : 'google' as const,
          lastActiveAt: typeof account.lastActiveAt === 'string' ? account.lastActiveAt : new Date(0).toISOString(),
        }));
      const registry = {
        activeUserId: typeof parsed.activeUserId === 'string' ? parsed.activeUserId : '',
        accounts,
      };
      // Migrate older vault entries by dropping client-readable refresh tokens.
      if (JSON.stringify(accounts) !== JSON.stringify(parsed.accounts)) {
        this.storage.setItem(key, JSON.stringify(registry));
      }
      return registry;
    } catch {
      return createAccountRegistry();
    }
  }

  private saveRegistry(registry: MultiAccountRegistry): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(this.resolveStorageKey(), JSON.stringify(registry));
    } catch {
      // Abaikan kegagalan penulisan penyimpanan ketika browser membatasi kuota.
    }
  }

  addAccount(session: StoredAccountSession, setActive = true): MultiAccountRegistry {
    const updated = upsertAccountInRegistry(this.loadRegistry(), session, setActive);
    this.saveRegistry(updated);
    return updated;
  }

  removeAccount(userId: string): MultiAccountRegistry {
    const updated = removeAccountFromRegistry(this.loadRegistry(), userId);
    this.saveRegistry(updated);
    return updated;
  }

  getActiveAccount(): StoredAccountSession | null {
    const registry = this.loadRegistry();
    if (!registry.activeUserId) return null;
    return registry.accounts.find((acc) => acc.userId === registry.activeUserId) ?? null;
  }

  clearAll(): void {
    if (!this.storage) return;
    try {
      this.storage.removeItem(this.resolveStorageKey());
    } catch {
      // Abaikan jika penyimpanan tidak tersedia.
    }
  }
}

export function setVaultOwner(ownerUserId: string): void {
  new MultiAccountVault().setOwner(ownerUserId);
}

export function clearVaultOwner(): void {
  new MultiAccountVault().clearOwner();
}

export function saveOAuthSessionToVault(params: {
  account: Omit<StoredAccountSession, 'lastActiveAt'> & { lastActiveAt?: string };
}): void {
  try {
    const vault = new MultiAccountVault();
    if (!vault.getOwner() && params.account.userId) {
      vault.setOwner(params.account.userId);
    }
    const existing = vault.loadRegistry().accounts.find((item) => item.userId === params.account.userId);
    vault.addAccount({
      ...params.account,
      nickname: existing?.nickname,
      lastActiveAt: params.account.lastActiveAt ?? new Date().toISOString(),
    }, true);
  } catch (err) {
    console.warn('Vault storage skipped:', err);
  }
}
