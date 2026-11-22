import { describe, expect, it } from 'vitest';
import { WorkflowSection } from '@/presentation/landing/workflow-section';
import { render } from '../helpers/render';

describe('WorkflowSection (Cara Pakai 4 Langkah)', () => {
  it('merender judul seksi alur cara pakai', () => {
    const res = render(<WorkflowSection />);

    expect(res.hasText('Alur Praktis')).toBe(true);
    expect(res.hasText('Cara Pakai HEALTY')).toBe(true);
  });

  it('merender keempat langkah bernomor dengan benar', () => {
    const res = render(<WorkflowSection />);

    expect(res.hasText('01')).toBe(true);
    expect(res.hasText('Masuk & Persetujuan Privasi')).toBe(true);

    expect(res.hasText('02')).toBe(true);
    expect(res.hasText('Konsultasi Triase atau Pindai')).toBe(true);

    expect(res.hasText('03')).toBe(true);
    expect(res.hasText('Analisis Klinis & Radar Faskes')).toBe(true);

    expect(res.hasText('04')).toBe(true);
    expect(res.hasText('Simpan SOAP & Jadwal Alarm')).toBe(true);
  });
});
