import {
  createAccountRegistry,
  removeAccountFromRegistry,
  upsertAccountInRegistry,
  type MultiAccountRegistry,
  type StoredAccountSession,
} from '@/domain/entities/multi-account';

export const VAULT_STORAGE_KEY = 'healty_multi_account_vault_v1';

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

  loadRegistry(): MultiAccountRegistry {
    if (!this.storage) {
      return createAccountRegistry();
    }
    try {
      const raw = this.storage.getItem(VAULT_STORAGE_KEY);
      if (!raw) return createAccountRegistry();
      const parsed = JSON.parse(raw) as Partial<MultiAccountRegistry>;
      if (!parsed || !Array.isArray(parsed.accounts)) {
        return createAccountRegistry();
      }
      return {
        activeUserId: typeof parsed.activeUserId === 'string' ? parsed.activeUserId : '',
        accounts: parsed.accounts,
      };
    } catch {
      return createAccountRegistry();
    }
  }

  private saveRegistry(registry: MultiAccountRegistry): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(VAULT_STORAGE_KEY, JSON.stringify(registry));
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
      this.storage.removeItem(VAULT_STORAGE_KEY);
    } catch {
      // Abaikan jika penyimpanan tidak tersedia.
    }
  }
}

export function saveOAuthSessionToVault(params: {
  accessToken: string;
  refreshToken: string;
  expiresAtSeconds?: string | null;
}): void {
  try {
    const parts = params.accessToken.split('.');
    const payloadPart = parts[1];
    if (!payloadPart) return;
    const payload = JSON.parse(atob(payloadPart.replace(/-/g, '+').replace(/_/g, '/')));
    const meta = payload.user_metadata || {};
    const vault = new MultiAccountVault();
    vault.addAccount(
      {
        userId: payload.sub || meta.sub || `user-${Date.now()}`,
        email: payload.email || meta.email || '',
        displayName: meta.full_name || meta.name || payload.email || 'Pasien',
        avatarUrl: meta.avatar_url || meta.picture || undefined,
        provider: 'google',
        refreshToken: params.refreshToken,
        lastActiveAt: new Date().toISOString(),
      },
      true,
    );
  } catch (err) {
    console.warn('Vault storage skipped:', err);
  }
}
