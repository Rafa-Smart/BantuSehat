import { describe, expect, it } from 'vitest';
import { ProblemSolutionSection } from '@/presentation/landing/problem-solution-section';
import { render } from '../helpers/render';

describe('ProblemSolutionSection (Tantangan Faskes vs Solusi MediCore AI)', () => {
  it('merender judul seksi tantangan vs solusi kesehatan', () => {
    const res = render(<ProblemSolutionSection />);

    expect(res.hasText('Mengapa HEALTY Hadir?')).toBe(true);
    expect(res.hasText('Solusi Nyata Faskes Primer')).toBe(true);
  });

  it('merender 3 pasangan masalah faskes dan solusi teknologi', () => {
    const res = render(<ProblemSolutionSection />);

    // Masalah 1
    expect(res.hasText('Antrean Panjang & Triase Lambat')).toBe(true);
    expect(res.hasText('Triase Instan KMK 1186/2022')).toBe(true);

    // Masalah 2
    expect(res.hasText('Rekam Medis Tercecer')).toBe(true);
    expect(res.hasText('SOAP Standar Permenkes 24/2022')).toBe(true);

    // Masalah 3
    expect(res.hasText('Ketidakpastian Stok Obat & Faskes')).toBe(true);
    expect(res.hasText('Radar GPS & Verifikasi BPOM')).toBe(true);
  });

  it('merender tag pembeda Tantangan dan Solusi HEALTY', () => {
    const res = render(<ProblemSolutionSection />);

    expect(res.hasText('Tantangan')).toBe(true);
    expect(res.hasText('Solusi HEALTY')).toBe(true);
  });
});
