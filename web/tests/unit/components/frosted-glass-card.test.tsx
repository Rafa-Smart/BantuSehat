import { describe, expect, it, vi } from 'vitest';
import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { render } from '../helpers/render';

describe('FrostedGlassCard (Paritas Mobile 1:1)', () => {
  it('merender child elemen dan konten teks dengan padding default', () => {
    const res = render(
      <FrostedGlassCard>
        <span>Kartu Klinis</span>
      </FrostedGlassCard>
    );

    expect(res.hasText('Kartu Klinis')).toBe(true);
    expect(res.html).toContain('p-5'); // 20px padding default
  });

  it('merender double-bezel outer shell saat enableDoubleBezel=true', () => {
    const res = render(
      <FrostedGlassCard enableDoubleBezel>
        <span>Konten Presisi Mesin</span>
      </FrostedGlassCard>
    );

    expect(res.html).toContain('data-double-bezel="true"');
    expect(res.html).toContain('p-[3px]');
    expect(res.html).toContain('rgba(42, 143, 152, 0.05)');
  });

  it('memiliki atribut tombol yang aksesibel jika interaktif (onClick)', () => {
    const handleClick = vi.fn();
    const res = render(
      <FrostedGlassCard onClick={handleClick}>
        <span>Kartu Klik</span>
      </FrostedGlassCard>
    );

    expect(res.hasRole('button')).toBe(true);
    expect(res.html).toContain('tabindex="0"');
    expect(res.html).toContain('cursor-pointer');
  });

  it('menerapkan border kontras tinggi dan menonaktifkan bayangan saat mode high contrast', () => {
    const res = render(
      <FrostedGlassCard highContrast>
        <span>Konten Kontras Tinggi</span>
      </FrostedGlassCard>
    );

    expect(res.html).toContain('border-text-main');
    expect(res.html).toContain('border-[1.5px]');
    expect(res.html).not.toContain('backdrop-blur');
  });

  it('mengizinkan kustomisasi radius, padding, dan warna isi', () => {
    const res = render(
      <FrostedGlassCard
        radius={32}
        fillColor="rgba(240, 249, 255, 0.9)"
        borderColor="#38BDF8"
        className="custom-card-class"
      >
        <span>Kustom</span>
      </FrostedGlassCard>
    );

    expect(res.html).toContain('custom-card-class');
    expect(res.html).toContain('rgba(240, 249, 255, 0.9)');
    expect(res.html).toContain('#38BDF8');
  });
});
