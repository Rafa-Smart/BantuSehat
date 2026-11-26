import { describe, expect, it, vi } from 'vitest';
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
import { AppShell } from '@/presentation/shell/app-shell';
import { render } from '../helpers/render';

describe('AppShell (Kerangka Responsif Aplikasi)', () => {
  it('merender judul halaman dan konten child di dalam kanvas', () => {
    const res = render(
      <AppShell title="Beranda Pasien">
        <div data-testid="app-content">Selamat datang di BantuSehat</div>
      </AppShell>
    );

    expect(res.hasText('Beranda Pasien')).toBe(true);
    expect(res.hasText('Selamat datang di BantuSehat')).toBe(true);
    expect(res.html).toContain('data-testid="app-content"');
  });

  it('merender AdaptiveSideNav untuk desktop dan FloatingNavDock untuk mobile', () => {
    const handleNavigate = vi.fn();
    const res = render(
      <AppShell
        currentPath="/app"
        onNavigate={handleNavigate}
        userEmail="pasien@bantusehat.id"
      >
        <div>Konten</div>
      </AppShell>
    );

    // Sidebar desktop
    expect(res.hasRole('complementary')).toBe(true);
    // Floating dock mobile
    expect(res.hasAria('label', 'Navigasi utama')).toBe(true);
  });

  it('dapat menyembunyikan navigasi jika showNav=false', () => {
    const res = render(
      <AppShell showNav={false}>
        <div>Mode Layar Penuh</div>
      </AppShell>
    );

    expect(res.hasRole('complementary')).toBe(false);
    expect(res.hasAria('label', 'Navigasi utama')).toBe(false);
    expect(res.hasText('Mode Layar Penuh')).toBe(true);
  });
});
