import { describe, expect, it, vi } from 'vitest';
import { BentoTile } from '@/presentation/components/bento-tile';
import { CameraIcon } from '@/presentation/components/icons';
import { render } from '../helpers/render';

describe('BentoTile (Paritas Mobile 1:1)', () => {
  it('merender judul, subjudul, tag eyebrow, dan ikon dengan benar', () => {
    const handleClick = vi.fn();
    const res = render(
      <BentoTile
        title="LabScan Analisis"
        subtitle="Ekstraksi nilai lab otomatis"
        tag="AKURAT"
        icon={<CameraIcon data-testid="bento-icon" />}
        onClick={handleClick}
      />
    );

    expect(res.hasText('LabScan Analisis')).toBe(true);
    expect(res.hasText('Ekstraksi nilai lab otomatis')).toBe(true);
    expect(res.hasText('AKURAT')).toBe(true);
    expect(res.html).toContain('data-testid="bento-icon"');
    expect(res.hasRole('button')).toBe(true);
  });

  it('menerapkan tema gelap navy saat isFeatured=true', () => {
    const res = render(
      <BentoTile
        title="Triase Darurat"
        subtitle="Konsultasi cepat triase klinis"
        tag="UTAMA"
        icon={<CameraIcon />}
        isFeatured
      />
    );

    expect(res.html).toContain('bg-navy-800');
    expect(res.html).toContain('text-white');
  });

  it('menggunakan accentColor kustom untuk icon container dan tag', () => {
    const res = render(
      <BentoTile
        title="Radar Apotek"
        subtitle="Cari faskes terdekat"
        tag="FASKES"
        icon={<CameraIcon />}
        accentColor="#10B981"
      />
    );

    expect(res.html).toContain('#10B981');
  });

  it('memiliki micro-press scale class active:scale-[0.98]', () => {
    const res = render(
      <BentoTile
        title="WoundScan"
        subtitle="Analisis luka"
        tag="P3K"
        icon={<CameraIcon />}
      />
    );

    expect(res.html).toContain('active:scale-[0.98]');
  });
});
