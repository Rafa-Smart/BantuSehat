import { describe, expect, it } from 'vitest';
import { SecurityComplianceSection } from '@/presentation/landing/security-compliance-section';
import { render } from '../helpers/render';

describe('SecurityComplianceSection (Keamanan Sistem & UU PDP)', () => {
  it('merender judul seksi standar keamanan dan kepatuhan hukum', () => {
    const res = render(<SecurityComplianceSection />);

    expect(res.hasText('Keamanan & Regulasi')).toBe(true);
    expect(res.hasText('Perlindungan Data Medis')).toBe(true);
  });

  it('merender 4 pilar keamanan utama', () => {
    const res = render(<SecurityComplianceSection />);

    // Pilar 1
    expect(res.hasText('Kepatuhan UU PDP No. 27/2022')).toBe(true);
    // Pilar 2
    expect(res.hasText('Sanitasi Log & Zero PII Leakage')).toBe(true);
    // Pilar 3
    expect(res.hasText('BFF Security & Cookie httpOnly')).toBe(true);
    // Pilar 4
    expect(res.hasText('Model STRIDE & PostgreSQL RLS')).toBe(true);
  });

  it('merender jaminan hak penghapusan akun berjenjang', () => {
    const res = render(<SecurityComplianceSection />);

    expect(res.hasText('Penghapusan Akun Berjenjang')).toBe(true);
  });
});
