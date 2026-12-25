import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_NAV_DESTINATIONS, FloatingNavDock } from '@/presentation/components/floating-nav-dock';
import { splitDestinations, splitMenu } from '@/presentation/components/dock-destinations';
import { render } from '../helpers/render';

describe('FloatingNavDock (kaca gelap seperti Flutter)', () => {
  it('menampilkan 4 tujuan utama di pill dan sisanya di menu "+"', () => {
    const res = render(<FloatingNavDock currentIndex={0} onIndexChanged={vi.fn()} />);

    for (const label of ['Beranda', 'Chat AI', 'Pengingat', 'Catatan']) {
      expect(res.hasAria('label', label)).toBe(true);
    }
    expect(res.hasAria('label', 'Menu aksi')).toBe(true);
    for (const label of ['Chats', 'Pindai', 'Radar']) expect(res.hasText(label)).toBe(true);
    expect(res.hasAria('label', 'Navigasi utama')).toBe(true);
  });

  it('menandai tab aktif dengan aria-selected dan indikator bergeser', () => {
    const res = render(<FloatingNavDock currentIndex={1} onIndexChanged={() => {}} />);

    expect(res.html).toContain('aria-selected="true"');
    expect(res.html).toContain('fnd-indicator');
    expect(res.html).toContain('--i:1');
  });

  it('tanpa indikator di pill bila tujuan aktif ada di menu "+"', () => {
    const pindai = DEFAULT_NAV_DESTINATIONS.findIndex((d) => d.label === 'Pindai');
    const res = render(<FloatingNavDock currentIndex={pindai} onIndexChanged={() => {}} />);

    expect(res.html).not.toContain('fnd-indicator');
    expect(res.html).toContain('data-active="true"');
  });

  it('menandai mode kontras tinggi lewat data-high-contrast', () => {
    const res = render(<FloatingNavDock currentIndex={0} onIndexChanged={() => {}} highContrast />);

    expect(res.html).toContain('data-high-contrast="true"');
  });

  it('tanpa tombol "+" bila destinasi 5 atau kurang', () => {
    const five = DEFAULT_NAV_DESTINATIONS.slice(0, 5);
    const res = render(<FloatingNavDock currentIndex={0} onIndexChanged={() => {}} destinations={five} />);

    expect(res.hasAria('label', 'Menu aksi')).toBe(false);
  });
});

describe('splitDestinations', () => {
  it('memakai label menu bawaan dan mempertahankan indeks asli', () => {
    const { primary, more } = splitDestinations(DEFAULT_NAV_DESTINATIONS);

    expect(primary.map((p) => p.dest.label)).toEqual(['Beranda', 'Chat AI', 'Pengingat', 'Catatan']);
    expect(more.map((m) => [m.dest.label, m.index])).toEqual([['Chats', 2], ['Pindai', 3], ['Radar', 4]]);
  });

  it('jatuh ke 4 utama pertama bila label menu tidak cocok', () => {
    const { primary, more } = splitDestinations(DEFAULT_NAV_DESTINATIONS, ['Tidak ada']);

    expect(primary).toHaveLength(4);
    expect(more).toHaveLength(3);
  });
});

describe('splitMenu dan sheet "Lainnya"', () => {
  const side = [
    'Beranda', 'Deteksi Dini', 'Wawancara', 'Pindai', 'Konsultasi', 'Chat AI', 'Komunitas', 'Chats', 'Radar', 'Pengaturan', 'Pengingat', 'Catatan',
  ].map((label) => ({ label, icon: DEFAULT_NAV_DESTINATIONS[0]!.icon, path: `/${label}` }));

  it('menu memuat 4 tujuan langsung dan sisanya masuk sheet', () => {
    const { more } = splitDestinations(side);
    const { menu, sheet } = splitMenu(more);

    expect(menu.map((m) => m.dest.label)).toEqual(['Deteksi Dini', 'Wawancara', 'Pindai', 'Komunitas']);
    expect(sheet.map((m) => m.dest.label)).toEqual(['Konsultasi', 'Chats', 'Radar', 'Pengaturan']);
  });

  it('semua destinasi tetap terjangkau: pill + menu + sheet = seluruh daftar', () => {
    const { primary, more } = splitDestinations(side);
    const { menu, sheet } = splitMenu(more);
    const reachable = [...primary, ...menu, ...sheet].map((m) => m.index).sort((a, b) => a - b);

    expect(reachable).toEqual(side.map((_, i) => i));
  });

  it('merender baris "Lainnya", sheet, dan tautan bantuan', () => {
    const res = render(<FloatingNavDock currentIndex={0} onIndexChanged={() => {}} destinations={side} />);

    expect(res.hasText('Lainnya')).toBe(true);
    expect(res.hasText('Menu lainnya')).toBe(true);
    expect(res.hasText('Panduan penggunaan')).toBe(true);
    expect(res.html).toContain('href="/sos"');
  });
});
