'use client';

import type { StoredAccountSession } from '@/domain/entities/multi-account';
import { NotificationPreferencesCard } from './notification-preferences-card';
import { TelegramReminderCard } from './telegram-reminder-card';
import { MedicalProfileSection } from '../profile/medical-profile-section';
import { AccessibilityCard } from './accessibility-card';
import { AccountProfileCard } from './account-profile-card';
import { AccountSwitcherCard } from './account-switcher-card';
import { ClinicalInfoCard } from './clinical-info-card';
import { PrivacyRightsCard } from './privacy-rights-card';
import { SettingsHero } from './settings-hero';
import { SettingsTabBar } from './settings-tab-bar';
import { settingsTabsForRole, type SettingsTabId } from './settings-tabs';
import { useIsPatientRole } from './use-settings-role';
import { useAccountSwitcher } from './use-account-switcher';
import { usePatientDataRights } from './use-patient-data-rights';
import { useSettingsTab } from './use-settings-tab';
import './settings-screen.css';

export type { SettingsTabId } from './settings-tabs';

export interface SettingsScreenProps {
  initialAccount?: StoredAccountSession | null;
  initialTab?: SettingsTabId;
  accounts?: StoredAccountSession[];
  onSwitchAccount?: (userId: string) => Promise<void> | void;
  switchError?: string | null;
  onAddGoogleAccount?: () => void;
  onRemoveAccount?: (userId: string) => void;
  onSetAccountNickname?: (userId: string, nickname: string) => void | Promise<void>;
  onLogout?: () => void;
  onLogoutAll?: () => void;
  onDeleteAccount?: () => Promise<void> | void;
  highContrast?: boolean;
  onToggleHighContrast?: () => void;
}

export function SettingsScreen({
  initialAccount,
  initialTab = 'akun',
  accounts = [],
  onSwitchAccount,
  switchError,
  onAddGoogleAccount,
  onRemoveAccount,
  onSetAccountNickname,
  onLogout,
  onLogoutAll,
  onDeleteAccount,
  highContrast = false,
  onToggleHighContrast,
}: SettingsScreenProps) {
  const { activeTab: requestedTab, setActiveTab } = useSettingsTab(initialTab);
  const isPatient = useIsPatientRole();
  const tabs = settingsTabsForRole(isPatient);
  const activeTab = tabs.some((tab) => tab.id === requestedTab) ? requestedTab : 'akun';
  const activeAccount = initialAccount || (accounts.length > 0 ? accounts[0] : null);
  const switcher = useAccountSwitcher({ activeAccount, onSwitchAccount, onSetAccountNickname });
  const rights = usePatientDataRights({ activeAccount, onDeleteAccount });

  return (
    <div className={`settings-page ${highContrast ? 'settings-page--hc' : ''}`}>
      {/* Hero Banner */}
      <SettingsHero onAddGoogleAccount={onAddGoogleAccount} showAddGoogleAccount={isPatient} />

      {/* Interactive Tab Navbar */}
      <SettingsTabBar tabs={tabs} activeTab={activeTab} onSelect={setActiveTab} />

      {/* Main Tab Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {activeTab === 'akun' && (
          <>
            {/* Card 1: Hero Profil Akun Aktif (Span 8 untuk pasien, penuh untuk dokter/admin) */}
            <AccountProfileCard
              activeAccount={activeAccount}
              onLogout={onLogout}
              onLogoutAll={onLogoutAll}
              fullWidth={!isPatient}
            />

            {/* Card 2: Multi-Account Switcher Vault (Span 4) — khusus pasien; dokter/admin tidak kelola banyak akun */}
            {isPatient && (
              <AccountSwitcherCard
                accounts={accounts}
                activeAccount={activeAccount}
                switchError={switchError}
                switcher={switcher}
                onRemoveAccount={onRemoveAccount}
                onAddGoogleAccount={onAddGoogleAccount}
              />
            )}
          </>
        )}

        {/* Tab 2: Profil Medis & Identitas Pasien (Span 12) */}
        {activeTab === 'profil' && (
          <div id="panel-profil" role="tabpanel" aria-labelledby="tab-profil" className="lg:col-span-12">
            <MedicalProfileSection />
          </div>
        )}

        {/* Tab 3: Preferensi Notifikasi (Span 6) + Telegram (Span 6) */}
        {activeTab === 'notifikasi' && (
          <div id="panel-notifikasi" role="tabpanel" aria-labelledby="tab-notifikasi" className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 flex">
              <NotificationPreferencesCard />
            </div>
            <div className="lg:col-span-6 flex">
              <TelegramReminderCard />
            </div>
          </div>
        )}

        {/* Tab 4: Aksesibilitas & Privasi */}
        {activeTab === 'privasi' && (
          <div id="panel-privasi" role="tabpanel" aria-labelledby="tab-privasi" className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Card 4: Aksesibilitas & Tampilan (Span 6) */}
            <AccessibilityCard highContrast={highContrast} onToggleHighContrast={onToggleHighContrast} />

            {/* Card 5: Privasi & Hak Pasien UU PDP (Span 6) */}
            <PrivacyRightsCard rights={rights} />
          </div>
        )}

        {/* Card 6: Informasi Klinis & Kebijakan (Span 12, Paritas ClinicalInfoScreen Mobile) */}
        <ClinicalInfoCard />
      </div>
    </div>
  );
}
