import { describe, expect, it, vi } from 'vitest';
import { AdaptiveSideNav } from '@/presentation/shell/adaptive-side-nav';
import { render } from '../helpers/render';

describe('AdaptiveSideNav (Navigasi Desktop >= 1024px)', () => {
  it('merender logo MediCore AI, 5 menu destinasi, dan tombol SOS', () => {
    const handleNavigate = vi.fn();
    const res = render(
      <AdaptiveSideNav
        currentPath="/app"
        onNavigate={handleNavigate}
        userEmail="pasien@healty.id"
      />
    );

    expect(res.hasText('HEALTY')).toBe(true);
    expect(res.hasText('MediCore AI')).toBe(true);
    expect(res.hasText('Beranda')).toBe(true);
    expect(res.hasText('Chat')).toBe(true);
    expect(res.hasText('Pindai')).toBe(true);
    expect(res.hasText('Radar')).toBe(true);
    expect(res.hasText('Catatan')).toBe(true);
    expect(res.hasText('Darurat 119 SOS')).toBe(true);
    expect(res.hasText('pasien@healty.id')).toBe(true);
    expect(res.hasRole('complementary')).toBe(true); // <aside>
  });

  it('memberikan status aktif (bg-sky-100 & text-navy-800) pada rute yang sesuai', () => {
    const res = render(
      <AdaptiveSideNav
        currentPath="/app/chat"
        onNavigate={() => {}}
      />
    );

    expect(res.html).toContain('aria-current="page"');
    expect(res.html).toContain('bg-sky-100');
    expect(res.html).toContain('text-navy-800');
  });

  it('menyediakan tombol logout jika onLogout diberikan', () => {
    const handleLogout = vi.fn();
    const res = render(
      <AdaptiveSideNav
        currentPath="/app"
        onNavigate={() => {}}
        onLogout={handleLogout}
      />
    );

    expect(res.hasText('Keluar')).toBe(true);
  });
});
