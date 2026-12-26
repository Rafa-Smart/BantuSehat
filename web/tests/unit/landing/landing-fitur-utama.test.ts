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

  it('mengganti "Tes pancaindra" menjadi Deteksi dini yang menjelaskan jenis tes dan cara tes', () => {
    expect(byTitle('Tes pancaindra')).toBe(-1);
    const i = byTitle('Deteksi dini');
    expect(i).toBeGreaterThanOrEqual(0);
    const feature = landingFeatures[i]!;
    expect(feature[4]).toBe('26');
    expect(feature[2]).toContain('ikuti petunjuk di layar');
    const bullets = feature[3].join(' ');
    for (const word of ['Penglihatan (8 tes)', 'Pendengaran', 'Daya ingat', 'Gerak tangan', 'Catatan tubuh']) {
      expect(bullets).toContain(word);
    }
    expect(featureRoutes[i]).toBe('/app/deteksi-dini');
  });
});
