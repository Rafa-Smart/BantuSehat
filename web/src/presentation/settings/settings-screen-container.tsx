'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AccountSessionUnavailableError, buildGoogleOAuthUrl, getAccountLabelFromServer, getCurrentAccountFromServer, MultiAccountVault, removeStoredAccountOnServer, signOutPatient, switchActiveAccountOnServer, updateAccountLabelOnServer } from '@/composition/account';
import type { StoredAccountSession } from '@/domain/entities/multi-account';
import { readHighContrast, writeHighContrast } from '@/composition/shell';
import { SettingsScreen } from './settings-screen';
import { useCommunityAvatar } from './use-community-avatar';

async function handleAccountSwitch(
  userId: string,
  accounts: StoredAccountSession[],
  activeAccount: StoredAccountSession | null,
  vault: MultiAccountVault,
  setSwitchError: (v: string | null) => void,
  setAccounts: (v: StoredAccountSession[]) => void,
  setActiveAccount: (v: StoredAccountSession | null) => void,
) {
  const target = accounts.find((a) => a.userId === userId);
  if (!target || userId === activeAccount?.userId) return;
  setSwitchError(null);
  try {
    const result = await switchActiveAccountOnServer({ userId });
    if (result.account.userId !== userId) {
      throw new Error('Server mengaktifkan akun yang berbeda dari pilihan Anda.');
    }
    try {
      const updated = vault.addAccount({ ...result.account, nickname: target.nickname, lastActiveAt: new Date().toISOString() }, true);
      setAccounts(updated.accounts);
      setActiveAccount(vault.getActiveAccount());
    } catch {
      // The server session is authoritative; reload will rehydrate account metadata.
    }
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- A full reload clears patient-scoped client caches after a session switch.
    window.location.assign('/app');
  } catch (error) {
    setSwitchError(error instanceof AccountSessionUnavailableError
      ? target.provider === 'google'
        ? `${target.nickname || target.displayName}: sesi perlu dihubungkan ulang. Pilih "Tambahkan Akun Google" dan masuk dengan akun yang sama.`
        : `${target.nickname || target.displayName}: sesi perlu dihubungkan ulang. Keluar lalu masuk dengan email akun ini.`
      : error instanceof Error ? error.message : 'Belum dapat beralih akun.');
  }
}

export function SettingsScreenContainer() {
  const router = useRouter();
  const [vault] = useState(() => new MultiAccountVault());
  // Server and first client render must match; load browser storage after hydration.
  const [accounts, setAccounts] = useState<StoredAccountSession[]>([]);
  const [activeAccount, setActiveAccount] = useState<StoredAccountSession | null>(null);
  const [highContrast, setHighContrast] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const communityAvatarUrl = useCommunityAvatar(activeAccount?.userId);

  useEffect(() => {
    queueMicrotask(() => setHighContrast(readHighContrast()));
    let mounted = true;
    const handleStorage = () => {
      setAccounts(vault.loadRegistry().accounts);
      setActiveAccount(vault.getActiveAccount());
    };
    handleStorage();
    window.addEventListener('storage', handleStorage);
    void getCurrentAccountFromServer()
      .then(async (account) => {
        if (!mounted || !account?.userId) return;
        if (!vault.getOwner()) {
          vault.setOwner(account.userId);
        }
        const previous = vault.loadRegistry().accounts.find((item) => item.userId === account.userId);
        const updated = vault.addAccount({
          ...account,
          nickname: previous?.nickname,
          lastActiveAt: new Date().toISOString(),
        }, true);
        setAccounts(updated.accounts);
        setActiveAccount(vault.getActiveAccount());
        // Hydrate labels from the profile API for accounts with a valid server session.
        // An old inactive account may need re-linking; keep its local label in that case.
        const hydrated = await Promise.all(updated.accounts.map(async (item) => {
          try {
            const nickname = await getAccountLabelFromServer(item.userId);
            return { ...item, nickname };
          } catch {
            return item;
          }
        }));
        if (!mounted) return;
        for (const item of hydrated) await vault.addAccount(item, item.userId === account.userId);
        setAccounts(vault.loadRegistry().accounts);
        setActiveAccount(vault.getActiveAccount());
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
      window.removeEventListener('storage', handleStorage);
    };
  }, [vault]);

  const displayAccount: StoredAccountSession | null = activeAccount && communityAvatarUrl
    ? { ...activeAccount, avatarUrl: communityAvatarUrl }
    : activeAccount;

  const handleSwitchAccount = (userId: string) =>
    handleAccountSwitch(userId, accounts, activeAccount, vault, setSwitchError, setAccounts, setActiveAccount);

  const handleAddGoogleAccount = () => {
    window.location.href = buildGoogleOAuthUrl('/app/pengaturan');
  };

  const handleRemoveAccount = async (userId: string) => {
    try {
      await removeStoredAccountOnServer(userId);
      const updated = vault.removeAccount(userId);
      setAccounts(updated.accounts);
      setActiveAccount(vault.getActiveAccount());
      setSwitchError(null);
    } catch (error) {
      setSwitchError(error instanceof Error ? error.message : 'Sesi akun belum dapat dihapus.');
    }
  };

  const handleLogout = async () => {
    await signOutPatient({ allAccounts: true });
    vault.clearOwner();
    router.push('/login');
    router.refresh();
  };

  const handleLogoutAll = async () => {
    await signOutPatient({ allAccounts: true });
    vault.clearAll();
    router.push('/login');
    router.refresh();
  };

  return (
    <SettingsScreen
      initialAccount={displayAccount}
      accounts={accounts}
      onSwitchAccount={handleSwitchAccount}
      switchError={switchError}
      onAddGoogleAccount={handleAddGoogleAccount}
      onRemoveAccount={handleRemoveAccount}
      onSetAccountNickname={async (userId, nickname) => {
        const account = accounts.find((item) => item.userId === userId);
        if (!account) return;
        setSwitchError(null);
        try {
          const savedNickname = await updateAccountLabelOnServer(userId, nickname);
          const updated = vault.addAccount(
            { ...account, nickname: savedNickname },
            userId === activeAccount?.userId,
          );
          setAccounts(updated.accounts);
          setActiveAccount(vault.getActiveAccount());
        } catch (error) {
          setSwitchError(error instanceof Error ? error.message : 'Label akun belum dapat disimpan.');
        }
      }}
      onLogout={handleLogout}
      onLogoutAll={handleLogoutAll}
      onDeleteAccount={async () => {
        vault.clearAll();
        await signOutPatient({ allAccounts: true });
        router.push('/login');
        router.refresh();
      }}
      highContrast={highContrast}
      onToggleHighContrast={() => {
        const next = !highContrast;
        setHighContrast(next);
        writeHighContrast(next);
      }}
    />
  );
}
