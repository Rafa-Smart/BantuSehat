export type SettingsTabId = 'akun' | 'profil' | 'notifikasi' | 'privasi';

export const SETTINGS_TABS: ReadonlyArray<{ id: SettingsTabId; label: string }> = [
  { id: 'akun', label: 'Akun & Keluarga' },
  { id: 'profil', label: 'Profil Medis' },
  { id: 'notifikasi', label: 'Notifikasi & Telegram' },
  { id: 'privasi', label: 'Aksesibilitas & Privasi' },
];
