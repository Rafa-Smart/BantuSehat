import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_NAV_DESTINATIONS, FloatingNavDock } from '@/presentation/components/floating-nav-dock';
import { render } from '../helpers/render';

describe('FloatingNavDock (Paritas Mobile 1:1)', () => {
  it('merender 5 destinasi utama: Beranda, Chat, Pindai, Radar, Catatan', () => {
    const handleIndexChanged = vi.fn();
    const res = render(
      <FloatingNavDock
        currentIndex={0}
        onIndexChanged={handleIndexChanged}
      />
    );

    expect(res.hasText('Beranda')).toBe(true);
    expect(res.hasText('Chat')).toBe(true);
    expect(res.hasText('Pindai')).toBe(true);
    expect(res.hasText('Radar')).toBe(true);
    expect(res.hasText('Catatan')).toBe(true);
    expect(res.hasAria('label', 'Navigasi utama')).toBe(true);
  });

  it('memberikan highlight pill dan aria-selected="true" pada tab aktif', () => {
    const res = render(
      <FloatingNavDock
        currentIndex={1} // Chat terpilih
        onIndexChanged={() => {}}
      />
    );

    expect(res.html).toContain('aria-selected="true"');
    expect(res.html).toContain('bg-sky-100');
    expect(res.html).toContain('text-navy-800');
  });

  it('menerapkan border kontras tinggi saat mode high contrast aktif', () => {
    const res = render(
      <FloatingNavDock
        currentIndex={0}
        onIndexChanged={() => {}}
        highContrast
      />
    );

    expect(res.html).toContain('border-text-main');
    expect(res.html).toContain('border-[1.5px]');
    expect(res.html).not.toContain('backdrop-blur');
  });

  it('mendukung mode 2 baris (twoRows=true) untuk viewport sempit', () => {
    const res = render(
      <FloatingNavDock
        currentIndex={2}
        onIndexChanged={() => {}}
        twoRows
      />
    );

    // Default berisi 7 destinasi: 4 kolom menjaga dock tetap dua baris (4 + 3), bukan tiga baris.
    expect(res.html).toContain('grid-cols-4');
    expect(res.html).not.toContain('grid-cols-3');
  });

  it('memakai 3 kolom bila destinasi 6 atau kurang', () => {
    const six = DEFAULT_NAV_DESTINATIONS.slice(0, 6);
    const res = render(
      <FloatingNavDock currentIndex={0} onIndexChanged={() => {}} destinations={six} twoRows />
    );

    expect(res.html).toContain('grid-cols-3');
  });
});
