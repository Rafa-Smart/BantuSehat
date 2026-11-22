import { describe, expect, it } from 'vitest';
import { FocusOverlayComparisonSlider } from '@/presentation/components/focus-overlay-comparison-slider';
import { render } from '../helpers/render';

describe('FocusOverlayComparisonSlider (Paritas Mobile 1:1)', () => {
  it('merender judul, tag instruksi "Geser pembatas", dan elemen slider pembatas', () => {
    const res = render(
      <FocusOverlayComparisonSlider
        originalImageUrl="https://example.com/original.jpg"
        overlayImageUrl="https://example.com/overlay.jpg"
      />
    );

    expect(res.hasText('Perbandingan foto')).toBe(true);
    expect(res.hasText('Geser pembatas')).toBe(true);
    expect(res.hasRole('slider')).toBe(true);
    expect(res.hasAria('label', 'Pembatas perbandingan gambar')).toBe(true);
    expect(res.hasAria('valuemin', '0')).toBe(true);
    expect(res.hasAria('valuemax', '100')).toBe(true);
  });

  it('merender lencana label "Foto Asli" dan "Deteksi AI" pada kedua sisi gambar', () => {
    const res = render(
      <FocusOverlayComparisonSlider
        originalImageUrl="https://example.com/original.jpg"
        overlayImageUrl="https://example.com/overlay.jpg"
      />
    );

    expect(res.hasText('Foto Asli')).toBe(true);
    expect(res.hasText('Deteksi AI')).toBe(true);
  });

  it('menggunakan posisi awal default 50% (aria-valuenow="50")', () => {
    const res = render(
      <FocusOverlayComparisonSlider
        originalImageUrl="https://example.com/original.jpg"
        overlayImageUrl="https://example.com/overlay.jpg"
        initialPosition={0.5}
      />
    );

    expect(res.hasAria('valuenow', '50')).toBe(true);
  });

  it('menangani kondisi saat gambar overlay belum tersedia dengan pesan informatif', () => {
    const res = render(
      <FocusOverlayComparisonSlider
        originalImageUrl="https://example.com/original.jpg"
      />
    );

    expect(res.hasText('Overlay deteksi belum tersedia')).toBe(true);
  });
});
