import { describe, expect, it } from 'vitest';
import { ExaminationCarousel } from '@/presentation/home/examination-carousel';
import { render } from '../helpers/render';

describe('ExaminationCarousel Component', () => {
  it('renders section title, subtitle, and all 3 examination service cards', () => {
    const res = render(<ExaminationCarousel />);

    // Heading
    expect(res.hasText('Pemeriksaan')).toBe(true);
    expect(res.hasText('Pilih jenis yang sesuai')).toBe(true);

    // 3 Cards
    expect(res.hasText('Hasil lab')).toBe(true);
    expect(res.hasText('Foto atau dokumen')).toBe(true);

    expect(res.hasText('Kulit')).toBe(true);
    expect(res.hasText('Tinjau foto kulit')).toBe(true);

    expect(res.hasText('Luka')).toBe(true);
    expect(res.hasText('Pantau kondisi luka')).toBe(true);

    // Links to scanner tabs
    const html = res.html;
    expect(html).toContain('href="/app/pindai?tab=lab"');
    expect(html).toContain('href="/app/pindai?tab=derma"');
    expect(html).toContain('href="/app/pindai?tab=luka"');
  });

  it('provides accessible aria labels and swipe hints', () => {
    const res = render(<ExaminationCarousel showSwipeHint />);

    expect(res.hasText('Geser')).toBe(true);
    const html = res.html;
    expect(html).toContain('aria-label="Hasil lab. Foto atau dokumen"');
    expect(html).toContain('aria-label="Kulit. Tinjau foto kulit"');
    expect(html).toContain('aria-label="Luka. Pantau kondisi luka"');
  });
});
