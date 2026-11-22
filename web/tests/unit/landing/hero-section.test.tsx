import { describe, expect, it } from 'vitest';
import { HeroSection } from '@/presentation/landing/hero-section';
import { render } from '../helpers/render';

describe('HeroSection (Value Proposition Klinis & Mockup Interaktif)', () => {
  it('merender badge akreditasi, judul utama klinis, dan subjudul regulasi', () => {
    const res = render(<HeroSection />);

    expect(res.hasText('Inovasi Kesehatan Traspac 2027')).toBe(true);
    expect(res.hasText('Asisten Triase & Skrining Klinis Terakreditasi AI')).toBe(true);
    expect(res.hasText('KMK No. HK.01.07/MENKES/1186/2022')).toBe(true);
    expect(res.hasText('BPOM PIONAS')).toBe(true);
  });

  it('merender tombol CTA ganda "Buka Aplikasi" dan "Unduh APK Android"', () => {
    const res = render(<HeroSection />);

    expect(res.hasText('Buka Aplikasi')).toBe(true);
    expect(res.hasText('Unduh APK Android')).toBe(true);
    expect(res.html).toContain('href="/app"');
    expect(res.html).toContain('href="/apk/healty.apk"');
  });

  it('merender kartu mockup simulasi rekam medis / triase klinis', () => {
    const res = render(<HeroSection />);

    expect(res.hasText('Simulasi Triase')).toBe(true);
    expect(res.hasText('Faringitis Akut')).toBe(true);
    expect(res.html).toContain('data-double-bezel="true"');
  });

  it('merender 3 pilar kepercayaan klinis (UU PDP, Standar Kemenkes, Bebas Biaya)', () => {
    const res = render(<HeroSection />);

    expect(res.hasText('UU PDP No. 27/2022')).toBe(true);
    expect(res.hasText('Standar Kemenkes RI')).toBe(true);
    expect(res.hasText('Akses Faskes Primer')).toBe(true);
  });
});
