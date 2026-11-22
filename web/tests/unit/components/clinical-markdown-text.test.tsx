import { describe, expect, it } from 'vitest';
import { ClinicalMarkdownText } from '@/presentation/components/clinical-markdown-text';
import { render } from '../helpers/render';

describe('ClinicalMarkdownText (Ponytail Markdown & Sitasi Medis)', () => {
  it('merender heading, bold, dan daftar butir dengan benar', () => {
    const markdown = `
### Anamnesis Klinis
Pasien mengeluh **demam tinggi** sejak 3 hari.
- Suhu: 38.5 C
- Nadi: 88x/menit
`;
    const res = render(<ClinicalMarkdownText content={markdown} />);

    expect(res.hasText('Anamnesis Klinis')).toBe(true);
    expect(res.hasText('Pasien mengeluh')).toBe(true);
    expect(res.hasText('demam tinggi')).toBe(true);
    expect(res.html).toContain('<strong');
    expect(res.html).toContain('<ul');
    expect(res.html).toContain('<li');
  });

  it('mendeteksi dan merender lencana sitasi resmi [KMK No. HK.01.07/MENKES/1186/2022]', () => {
    const markdown = 'Terapi sesuai panduan [KMK No. HK.01.07/MENKES/1186/2022] lini pertama.';
    const res = render(<ClinicalMarkdownText content={markdown} />);

    expect(res.html).toContain('data-citation="true"');
    expect(res.hasText('KMK No. HK.01.07/MENKES/1186/2022')).toBe(true);
    expect(res.html).toContain('bg-sky-100');
  });

  it('mendeteksi dan merender sitasi BPOM PIONAS', () => {
    const markdown = 'Dosis parasetamol terverifikasi di [BPOM PIONAS].';
    const res = render(<ClinicalMarkdownText content={markdown} />);

    expect(res.html).toContain('data-citation="true"');
    expect(res.hasText('BPOM PIONAS')).toBe(true);
  });

  it('mendeteksi dan merender kotak bahaya red flag (> [!RED_FLAG])', () => {
    const markdown = `
Rencana tindak lanjut awal.
> [!RED_FLAG]
> Pasien mengalami sesak napas berat dan sianosis, segera rujuk ke IGD 119.
`;
    const res = render(<ClinicalMarkdownText content={markdown} />);

    expect(res.hasRole('alert')).toBe(true);
    expect(res.html).toContain('data-red-flag="true"');
    expect(res.hasText('segera rujuk ke IGD 119')).toBe(true);
    expect(res.html).toContain('bg-rose-50');
  });
});
