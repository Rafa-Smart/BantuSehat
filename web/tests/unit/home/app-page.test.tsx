import { describe, expect, it, vi } from 'vitest';
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
import AppPage from '@/app/app/page';
import { render } from '../helpers/render';

describe('AppPage (/app) Protected Dashboard Route', () => {
  it('renders Home Dashboard wrapped inside AppShell with activeTab="home"', async () => {
    const element = await AppPage();
    const res = render(element);

    // AppShell & Navigation elements
    expect(res.html).toContain('Beranda');
    expect(res.html).toContain('Chat');
    expect(res.html).toContain('Pindai');
    expect(res.html).toContain('Radar');
    expect(res.html).toContain('Catatan');

    // Home Dashboard elements
    expect(res.hasText('RUANG KESEHATAN ANDA')).toBe(true);
    expect(res.hasText('Apa yang Anda')).toBe(true);
    expect(res.hasText('Mulai dari yang Anda rasakan')).toBe(true);
    expect(res.hasText('Bantuan darurat & profil ICE')).toBe(true);
    expect(res.hasText('Pemeriksaan')).toBe(true);
    expect(res.hasText('Cari layanan kesehatan')).toBe(true);
    expect(res.hasText('Jadwal Perawatan & Obat')).toBe(true);
    expect(res.hasText('Catatan kesehatan')).toBe(true);
  });
});
