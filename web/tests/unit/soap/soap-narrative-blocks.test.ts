import { describe, expect, it } from 'vitest';
import { parseNarrativeBlocks } from '@/domain/soap/soap-narrative-blocks';

describe('parseNarrativeBlocks', () => {
  it('memecah butir dengan arti dan langkah', () => {
    const groups = parseNarrativeBlocks('- Pendengaran (2026-12-24): kanan 5 dari 7\n  Artinya: ada nada tak terdengar\n  Langkah: periksa ke THT');
    expect(groups).toEqual([{ items: [{ text: 'Pendengaran (2026-12-24): kanan 5 dari 7', meaning: 'ada nada tak terdengar', step: 'periksa ke THT' }] }]);
  });

  it('mengenali judul kelompok pada penilaian', () => {
    const groups = parseNarrativeBlocks('Perlu diperhatikan:\n- A\n\nTampak dalam batas normal:\n- B');
    expect(groups.map((g) => g.heading)).toEqual(['Perlu diperhatikan', 'Tampak dalam batas normal']);
  });

  it('teks bebas dari AI tetap menjadi satu butir', () => {
    const groups = parseNarrativeBlocks('Tekanan darah Anda sedikit tinggi.');
    expect(groups[0]?.items[0]?.text).toBe('Tekanan darah Anda sedikit tinggi.');
  });
});
