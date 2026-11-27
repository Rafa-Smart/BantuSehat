export const MAX_VAULT_ACCOUNTS = 5;

export interface StoredAccountSession {
  userId: string;
  email: string;
  displayName: string;
  nickname?: string;
  avatarUrl?: string;
  provider: 'google' | 'email';
  refreshToken: string;
  lastActiveAt: string;
}

export interface MultiAccountRegistry {
  activeUserId: string;
  accounts: StoredAccountSession[];
}

export function createAccountRegistry(): MultiAccountRegistry {
  return {
    activeUserId: '',
    accounts: [],
  };
}

export function upsertAccountInRegistry(
  registry: MultiAccountRegistry,
  session: StoredAccountSession,
  setActive = true,
): MultiAccountRegistry {
  const existingIndex = registry.accounts.findIndex((acc) => acc.userId === session.userId);
  let updatedAccounts = [...registry.accounts];

  const effectiveTimestamp = session.lastActiveAt || new Date().toISOString();

  if (existingIndex >= 0) {
    updatedAccounts[existingIndex] = {
      ...session,
      lastActiveAt: effectiveTimestamp,
    };
  } else {
    updatedAccounts.push({
      ...session,
      lastActiveAt: effectiveTimestamp,
    });
  }

  // Urutkan menurun berdasarkan lastActiveAt terbaru
  updatedAccounts.sort((a, b) => new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime());

  // Batasi hingga maksimal akun yang diperbolehkan di perangkat (evict oldest)
  if (updatedAccounts.length > MAX_VAULT_ACCOUNTS) {
    updatedAccounts = updatedAccounts.slice(0, MAX_VAULT_ACCOUNTS);
  }

  return {
    activeUserId: setActive ? session.userId : (registry.activeUserId || session.userId),
    accounts: updatedAccounts,
  };
}

export function removeAccountFromRegistry(
  registry: MultiAccountRegistry,
  userId: string,
): MultiAccountRegistry {
  const filtered = registry.accounts.filter((acc) => acc.userId !== userId);
  let nextActiveId = registry.activeUserId;

  if (registry.activeUserId === userId) {
    const firstRemaining = filtered[0];
    nextActiveId = firstRemaining ? firstRemaining.userId : '';
  }

  return {
    activeUserId: nextActiveId,
    accounts: filtered,
  };
}
