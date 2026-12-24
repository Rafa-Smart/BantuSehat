import { VAULT_OWNER_STORAGE_KEY, VAULT_STORAGE_KEY } from '@/data/auth/multi-account-vault';

/**
 * Kunci penyimpanan per akun (setara penyimpanan per akun di Flutter), agar data satu akun
 * tidak terbaca akun lain di perangkat yang sama.
 */
function localStorageOrNull(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

interface VaultRegistry {
  activeUserId?: unknown;
  accounts?: unknown[];
}

function readVault(storage: Storage): VaultRegistry | null {
  const owner = storage.getItem(VAULT_OWNER_STORAGE_KEY)?.trim();
  const raw = storage.getItem(owner ? `${VAULT_STORAGE_KEY}:${owner}` : VAULT_STORAGE_KEY);
  return raw ? (JSON.parse(raw) as VaultRegistry) : null;
}

/** ID akun aktif dari vault multi-akun; string kosong bila belum ada sesi. */
export function activeAccountId(): string {
  const storage = localStorageOrNull();
  if (!storage) return '';
  try {
    const vault = readVault(storage);
    return typeof vault?.activeUserId === 'string' ? vault.activeUserId : '';
  } catch {
    return '';
  }
}

/**
 * `key:<idAkun>` untuk akun aktif. Data lama tanpa akun dipindahkan hanya bila perangkat
 * berisi satu akun; dengan beberapa akun, kunci global tidak punya pemilik pasti.
 */
export function accountScopedKey(key: string, storage: Storage | null = localStorageOrNull()): string {
  if (!storage) return key;
  try {
    const vault = readVault(storage);
    const userId = typeof vault?.activeUserId === 'string' ? vault.activeUserId : '';
    if (!userId) return key;
    const scoped = `${key}:${userId}`;
    if (!storage.getItem(scoped) && vault?.accounts?.length === 1) {
      const legacy = storage.getItem(key);
      if (legacy) {
        storage.setItem(scoped, legacy);
        storage.removeItem(key);
      }
    }
    return scoped;
  } catch {
    return key;
  }
}
