import { describe, expect, it } from 'vitest';
import { FaqSection } from '@/presentation/landing/faq-section';
import { render } from '../helpers/render';

describe('FaqSection (FAQ Klinis & Teknis Ponytail)', () => {
  it('merender judul seksi FAQ', () => {
    const res = render(<FaqSection />);

    expect(res.hasText('Pertanyaan Umum')).toBe(true);
    expect(res.hasText('Kerap Ditanyakan')).toBe(true);
  });

  it('menggunakan elemen native <details> dan <summary> murni tanpa library luar', () => {
    const res = render(<FaqSection />);

    expect(res.html).toContain('<details');
    expect(res.html).toContain('<summary');
  });

  it('memuat pertanyaan penting seputar akurasi AI dan UU PDP', () => {
    const res = render(<FaqSection />);

    expect(res.hasText('Apakah rekomendasi AI di HEALTY menggantikan diagnosis dokter?')).toBe(true);
    expect(res.hasText('Bagaimana HEALTY menjaga keamanan dan kerahasiaan data medis saya?')).toBe(true);
    expect(res.hasText('Apakah fitur Darurat 119 SOS dapat diakses tanpa login?')).toBe(true);
  });
});
