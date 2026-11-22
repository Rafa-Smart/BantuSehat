import { describe, expect, it } from 'vitest';
import { BentoFeaturesSection } from '@/presentation/landing/bento-features-section';
import { render } from '../helpers/render';

describe('BentoFeaturesSection (Bento 6 Modul Fitur Unggulan)', () => {
  it('merender judul seksi modul fitur unggulan', () => {
    const res = render(<BentoFeaturesSection />);

    expect(res.hasText('6 Modul Klinis Terintegrasi')).toBe(true);
    expect(res.hasText('Teknologi Medis Terdepan')).toBe(true);
  });

  it('merender keenam fitur inti dengan benar', () => {
    const res = render(<BentoFeaturesSection />);

    expect(res.hasText('Triase Klinis Cerdas')).toBe(true);
    expect(res.hasText('Scanner Hub 3-in-1')).toBe(true);
    expect(res.hasText('Radar Faskes & Apotek')).toBe(true);
    expect(res.hasText('Lembar SOAP Digital')).toBe(true);
    expect(res.hasText('Pengingat Tepat Waktu')).toBe(true);
    expect(res.hasText('Darurat 119 SOS')).toBe(true);
  });

  it('merender tag eyebrow masing-masing modul', () => {
    const res = render(<BentoFeaturesSection />);

    expect(res.hasText('TERAKREDITASI')).toBe(true);
    expect(res.hasText('MULTI-MODAL')).toBe(true);
    expect(res.hasText('GPS REALTIME')).toBe(true);
    expect(res.hasText('PERMENKES 24/2022')).toBe(true);
    expect(res.hasText('EXACT ALARM')).toBe(true);
    expect(res.hasText('BYPASS LOGIN')).toBe(true);
  });
});
