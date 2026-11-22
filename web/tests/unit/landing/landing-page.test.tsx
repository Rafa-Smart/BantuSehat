import { describe, expect, it } from 'vitest';
import Home from '@/app/page';
import { render } from '../helpers/render';

describe('Home (Landing Page Assembly)', () => {
  it('renders all sections and landmarks within the page', () => {
    const res = render(<Home />);

    // PublicNavbar
    expect(res.hasRole('banner')).toBe(true);
    expect(res.hasText('HEALTY')).toBe(true);
    expect(res.hasText('Panduan')).toBe(true);
    expect(res.hasText('Masuk')).toBe(true);

    // HeroSection
    expect(res.hasText('Asisten Triase & Skrining Klinis Terakreditasi AI')).toBe(true);
    expect(res.hasText('Buka Aplikasi')).toBe(true);

    // ProblemSolutionSection
    expect(res.hasText('Mengapa HEALTY Hadir?')).toBe(true);
    expect(res.hasText('Tantangan Nyata Kesehatan')).toBe(true);

    // BentoFeaturesSection
    expect(res.hasText('6 Modul Klinis Terintegrasi')).toBe(true);
    expect(res.hasText('Triase Klinis Cerdas')).toBe(true);
    expect(res.hasText('Scanner Hub 3-in-1')).toBe(true);

    // WorkflowSection
    expect(res.hasText('Cara Pakai HEALTY')).toBe(true);
    expect(res.hasText('Masuk & Persetujuan Privasi')).toBe(true);

    // SecurityComplianceSection
    expect(res.hasText('Perlindungan Data Medis Standar Tertinggi')).toBe(true);
    expect(res.hasText('Kepatuhan UU PDP No. 27/2022')).toBe(true);

    // FaqSection
    expect(res.hasText('Kerap Ditanyakan seputar HEALTY')).toBe(true);

    // PublicFooter
    expect(res.hasRole('contentinfo')).toBe(true);
    expect(res.hasText('Traspac Competition 2027')).toBe(true);
  });
});
