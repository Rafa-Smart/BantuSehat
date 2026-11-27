'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MultiAccountVault } from '@/data/auth/multi-account-vault';
import { buildGoogleOAuthUrl, signOutPatient, switchActiveAccountOnServer } from '@/data/auth/auth-client';
import type { StoredAccountSession } from '@/domain/entities/multi-account';
import { SettingsScreen } from './settings-screen';

export function SettingsScreenContainer() {
  const router = useRouter();
  const [vault] = useState(() => new MultiAccountVault());
  const [accounts, setAccounts] = useState<StoredAccountSession[]>(() => {
    if (typeof window !== 'undefined') {
      return vault.loadRegistry().accounts;
    }
    return [];
  });
  const [activeAccount, setActiveAccount] = useState<StoredAccountSession | null>(() => {
    if (typeof window !== 'undefined') {
      return vault.getActiveAccount();
    }
    return null;
  });
  const [highContrast, setHighContrast] = useState(false);

  useEffect(() => {
    const handleStorage = () => {
      setAccounts(vault.loadRegistry().accounts);
      setActiveAccount(vault.getActiveAccount());
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [vault]);

  const handleSwitchAccount = async (userId: string) => {
    const target = accounts.find((a) => a.userId === userId);
    if (!target) return;

    try {
      if (target.refreshToken) {
        await switchActiveAccountOnServer(target.refreshToken);
      }
      const updated = vault.addAccount(target, true);
      setAccounts(updated.accounts);
      setActiveAccount(vault.getActiveAccount());
      // Drop mounted client state (chat, screening and SOAP) before rendering
      // under the newly activated patient session.
      window.location.assign('/app');
    } catch {
      window.location.href = buildGoogleOAuthUrl('/app/pengaturan');
    }
  };

  const handleAddGoogleAccount = () => {
    window.location.href = buildGoogleOAuthUrl('/app/pengaturan');
  };

  const handleRemoveAccount = (userId: string) => {
    const updated = vault.removeAccount(userId);
    setAccounts(updated.accounts);
    setActiveAccount(vault.getActiveAccount());
  };

  const handleLogout = async () => {
    if (activeAccount) {
      vault.removeAccount(activeAccount.userId);
    }
    await signOutPatient();
    router.push('/login');
    router.refresh();
  };

  const handleLogoutAll = async () => {
    vault.clearAll();
    await signOutPatient();
    router.push('/login');
    router.refresh();
  };

  return (
    <SettingsScreen
      initialAccount={activeAccount}
      accounts={accounts}
      onSwitchAccount={handleSwitchAccount}
      onAddGoogleAccount={handleAddGoogleAccount}
      onRemoveAccount={handleRemoveAccount}
      onSetAccountNickname={(userId, nickname) => {
        const account = accounts.find((item) => item.userId === userId);
        if (!account) return;
        const updated = vault.addAccount({ ...account, nickname }, userId === activeAccount?.userId);
        setAccounts(updated.accounts);
        setActiveAccount(vault.getActiveAccount());
      }}
      onLogout={handleLogout}
      onLogoutAll={handleLogoutAll}
      onDeleteAccount={async () => {
        vault.clearAll();
        await signOutPatient();
        router.push('/login');
        router.refresh();
      }}
      highContrast={highContrast}
      onToggleHighContrast={() => setHighContrast((prev) => !prev)}
    />
  );
}
