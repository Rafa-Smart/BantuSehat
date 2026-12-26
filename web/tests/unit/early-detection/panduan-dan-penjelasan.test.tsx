import { describe, expect, it } from 'vitest';
import { buildScreeningExplanation } from '@/domain/early-detection/result-explanation';
import { TEST_GUIDE_IDS, TEST_GUIDES } from '@/domain/early-detection/test-guides';
import { DOMAIN_META } from '@/presentation/early-detection/early-detection-catalog';
import { pickInitialTest } from '@/presentation/early-detection/pick-initial-test';
import { TestGuideCard } from '@/presentation/components/test-guide-card';
import { render } from '../helpers/render';

describe('Deteksi Dini: satu kartu per tes', () => {
  it('Penglihatan 8, Pendengaran 1, Daya pikir 8 kartu, semuanya tautan unik', () => {
    expect(DOMAIN_META.vision.modules).toHaveLength(8);
    expect(DOMAIN_META.hearing.modules).toHaveLength(1);
    expect(DOMAIN_META.cognitive.modules).toHaveLength(8);
    const hrefs = Object.values(DOMAIN_META).flatMap((d) => d.modules.map((m) => m.href));
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it('kartu daya pikir langsung menunjuk tes lewat ?tes= yang dikenal layar', () => {
    for (const m of DOMAIN_META.cognitive.modules) expect(m.href).toMatch(/^\/app\/pemantauan-kognitif\?tes=[a-z_]+$/);
    expect(pickInitialTest('stroop', ['reaction', 'stroop'] as const, 'reaction')).toBe('stroop');
    expect(pickInitialTest('ngawur', ['reaction', 'stroop'] as const, 'reaction')).toBe('reaction');
    expect(pickInitialTest(undefined, ['reaction', 'stroop'] as const, 'reaction')).toBe('reaction');
  });
});

describe('Panduan tes', () => {
  it('setiap tes punya tujuan, persiapan, langkah, dan durasi', () => {
    expect(TEST_GUIDE_IDS).toHaveLength(17);
    for (const id of TEST_GUIDE_IDS) {
      const g = TEST_GUIDES[id];
      expect(g.purpose.length).toBeGreaterThan(40);
      expect(g.prepare.length).toBeGreaterThan(0);
      expect(g.steps.length).toBeGreaterThanOrEqual(3);
      expect(g.duration).toContain('menit');
    }
  });

  it('kartu panduan menampilkan untuk apa, persiapan, dan langkah bernomor', () => {
    const res = render(<TestGuideCard id="acuity" />);
    expect(res.hasText('Untuk apa')).toBe(true);
    expect(res.hasText('Yang perlu disiapkan')).toBe(true);
    expect(res.hasText('Langkah-langkahnya')).toBe(true);
    expect(res.html).toContain('<ol');
    expect(res.hasText('Tumbling E')).toBe(true);
  });
});

describe('Penjelasan hasil', () => {
  const base = { title: 'Ketajaman Mata', reliability: 'high' as const, metrics: [{ label: 'Mata Kanan', value: '6/6' }], purpose: 'Mengetahui ketajaman.' };

  it('memuat ringkasan, alasan, dan langkah berikutnya sesuai status', () => {
    const ex = buildScreeningExplanation({ ...base, status: 'consult' });
    expect(ex.sections.map((s) => s.id)).toEqual(['ringkasan', 'alasan', 'langkah']);
    expect(ex.sections[0]!.items[0]!.text).toContain('Mata Kanan: 6/6');
    expect(ex.sections[2]!.items[0]!.text).toContain('Periksakan');
    expect(ex.notice).toContain('bukan diagnosis');
  });

  it('keandalan rendah menyuruh ulang tes dan tidak memakai angka karangan', () => {
    const ex = buildScreeningExplanation({ ...base, status: 'normal', reliability: 'low' });
    const why = ex.sections[1]!.items.map((i) => i.text).join(' ');
    expect(why).toContain('tidak konsisten');
    expect(why).toContain('Ulangi tes');
  });
});
