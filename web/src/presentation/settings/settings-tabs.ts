export type SettingsTabId = 'akun' | 'profil' | 'notifikasi' | 'privasi';

export const SETTINGS_TABS: ReadonlyArray<{ id: SettingsTabId; label: string }> = [
  { id: 'akun', label: 'Akun & Keluarga' },
  { id: 'profil', label: 'Profil Medis' },
  { id: 'notifikasi', label: 'Notifikasi & Telegram' },
  { id: 'privasi', label: 'Aksesibilitas & Privasi' },
];

/** Dokter dan admin hanya memakai bagian akun; profil medis, notifikasi Telegram, serta aksesibilitas/privasi pasien disembunyikan. */
export function settingsTabsForRole(isPatient: boolean): ReadonlyArray<{ id: SettingsTabId; label: string }> {
  return isPatient ? SETTINGS_TABS : SETTINGS_TABS.filter((tab) => tab.id === 'akun');
}
