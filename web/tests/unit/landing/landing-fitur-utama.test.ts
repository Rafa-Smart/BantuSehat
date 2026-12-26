import { describe, expect, it } from 'vitest';
import { featureRoutes, landingFeatures } from '@/presentation/landing/landing-features';

describe('fitur utama di landing', () => {
  const byTitle = (title: string) => landingFeatures.findIndex((f) => f[0] === title);

  it('mengganti "Tes awal penyakit" menjadi Wawancara dengan angka yang benar', () => {
    expect(byTitle('Tes awal penyakit')).toBe(-1);
    const i = byTitle('Wawancara');
    expect(i).toBeGreaterThanOrEqual(0);
    const text = [landingFeatures[i]![1], landingFeatures[i]![2], ...landingFeatures[i]![3]].join(' ');
    expect(text).toContain('35 wawancara');
    expect(text).toContain('293 pertanyaan');
    expect(featureRoutes[i]).toBe('/app/skrining');
  });
});
