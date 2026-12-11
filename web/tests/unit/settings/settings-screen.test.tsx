import { describe, expect, it, vi } from 'vitest';
import { SettingsScreen } from '@/presentation/settings/settings-screen';
import type { StoredAccountSession } from '@/domain/entities/multi-account';
import { render } from '../helpers/render';

describe('SettingsScreen', () => {
  const currentAccount: StoredAccountSession = {
    userId: 'user-test-1',
    email: 'pasien@keluarga.com',
    displayName: 'Pasien Utama',
    provider: 'google',
    lastActiveAt: '2026-11-24T12:00:00Z',
  };

  it('renders current profile information and multi-account switcher on default Akun tab while hiding other tabs', () => {
    const res = render(
      <SettingsScreen
        initialAccount={currentAccount}
        accounts={[currentAccount]}
        onSwitchAccount={vi.fn()}
        onAddGoogleAccount={vi.fn()}
        onRemoveAccount={vi.fn()}
        onLogout={vi.fn()}
        onLogoutAll={vi.fn()}
      />
    );

    expect(res.hasRole('tablist')).toBe(true);
    expect(res.hasText('Pasien Utama')).toBe(true);
    expect(res.hasText('pasien@keluarga.com')).toBe(true);
    expect(res.hasText('Tambahkan Akun Google')).toBe(true);
    expect(res.hasText('Mode Kontras Tinggi')).toBe(false);
    expect(res.hasText('Hak Data Pasien')).toBe(false);
  });

  it('renders accessibility and privacy cards when Privasi tab is selected', () => {
    const res = render(
      <SettingsScreen
        initialAccount={currentAccount}
        initialTab="privasi"
        accounts={[currentAccount]}
        onSwitchAccount={vi.fn()}
        onAddGoogleAccount={vi.fn()}
      />
    );

    expect(res.hasText('Mode Kontras Tinggi')).toBe(true);
    expect(res.hasText('Hak Data Pasien')).toBe(true);
    expect(res.hasText('Sesi Pasien Aktif')).toBe(false);
  });
});
