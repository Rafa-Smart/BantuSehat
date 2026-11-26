import { describe, expect, it } from 'vitest';
import {
  formatSoapDateIndonesian,
  isSha256Valid,
  formatPainScaleLabel,
  formatSoapFullText,
  type SoapRecord,
} from '@/domain/entities/soap';

describe('SOAP Domain Entities & Helpers', () => {
  describe('formatSoapDateIndonesian', () => {
    it('formats ISO dates in Indonesian date-time format', () => {
      const formatted = formatSoapDateIndonesian('2026-11-23T08:30:00.000Z');
      expect(formatted).toContain('2026');
      expect(formatted).toContain('November');
      expect(formatted).toContain('•');
    });

    it('returns fallback string for invalid date formats', () => {
      expect(formatSoapDateIndonesian('')).toBe('Waktu pembuatan belum dapat ditampilkan.');
      expect(formatSoapDateIndonesian('invalid-date')).toBe('Waktu pembuatan belum dapat ditampilkan.');
    });
  });

  describe('isSha256Valid', () => {
    it('validates 64-character hexadecimal SHA-256 strings', () => {
      const validHash = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
      expect(isSha256Valid(validHash)).toBe(true);

      expect(isSha256Valid('e3b0c44298fc1c14')).toBe(false);
      expect(isSha256Valid('not-a-valid-hex-hash-0123456789abcdef0123456789abcdef0123456789')).toBe(false);
      expect(isSha256Valid('')).toBe(false);
    });
  });

  describe('formatPainScaleLabel', () => {
    it('returns appropriate clinical label and color token for pain scale', () => {
      expect(formatPainScaleLabel(0)).toEqual({ text: '0/10 — Tidak Nyeri', color: 'slate' });
      expect(formatPainScaleLabel(2)).toEqual({ text: '2/10 — Nyeri Ringan', color: 'emerald' });
      expect(formatPainScaleLabel(5)).toEqual({ text: '5/10 — Nyeri Sedang', color: 'amber' });
      expect(formatPainScaleLabel(8)).toEqual({ text: '8/10 — Nyeri Berat', color: 'orange' });
      expect(formatPainScaleLabel(10)).toEqual({ text: '10/10 — Nyeri Sangat Berat', color: 'rose' });
      expect(formatPainScaleLabel(null)).toEqual({ text: 'Tidak tercatat', color: 'slate' });
    });
  });

  describe('formatSoapFullText', () => {
    const dummyRecord: SoapRecord = {
      recordId: 'rec-soap-100',
      recordNumber: 'RME-20261123-001',
      createdAt: '2026-11-23T08:30:00Z',
      patient: {
        fullName: 'Budi Santoso',
        maskedNik: '3171**********01',
        gender: 'Laki-laki',
        ageYears: 35,
      },
      subjective: {
        chiefComplaint: 'Demam tinggi dan sakit kepala sejak 3 hari',
        durationDays: 3,
        painScale: 5,
        consultationSummary: 'Pasien mengeluh demam disertai menggigil.',
      },
      objective: {
        labFindings: ['Trombosit: 95.000 /uL (Rendah)', 'Hematokrit: 46% (Meningkat)'],
        skinFindings: ['Petekie pada kedua lengan bawah'],
        woundFindings: [],
        summary: 'TD: 110/70 mmHg, Nadi: 88x/menit, Suhu: 38.8 C',
      },
      assessment: {
        primaryDiagnoses: ['Demam Berdarah Dengue (Dengue Haemorrhagic Fever)'],
        icd10Codes: ['A91'],
        clinicalImpression: 'Suspek DBD derajat II dengan trombositopenia dan hemokonsentrasi.',
      },
      plan: {
        referralRecommendation: 'Rujuk segera ke IGD RS terdekat untuk rawat inap.',
        nearestReferralFacility: 'RSUD Tarakan',
        suggestedMedications: ['Paracetamol 500mg bila demam', 'Cairan rehidrasi oral'],
        firstAidAction: 'Tirah baring, kompres air hangat, rehidrasi cairan oral adekuat.',
      },
      digitalSignatureSha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      verificationQrUrl: 'https://bantusehat.id/verify/rec-soap-100',
      legalDisclaimer: 'Pratinjau otomatis Permenkes No. 24/2022; bukan rekam medis definitif tanpa verifikasi dokter.',
    };

    it('generates well-structured full text copyable to clipboard', () => {
      const text = formatSoapFullText(dummyRecord);

      expect(text).toContain('REKAM MEDIS ELEKTRONIK (RME) — FORMAT S-O-A-P');
      expect(text).toContain('Nomor RME: RME-20261123-001');
      expect(text).toContain('Budi Santoso');
      expect(text).toContain('3171**********01');
      expect(text).toContain('[S] SUBJECTIVE (Keluhan Pasien):');
      expect(text).toContain('Demam tinggi dan sakit kepala sejak 3 hari');
      expect(text).toContain('[O] OBJECTIVE (Hasil Pemeriksaan & Skrining):');
      expect(text).toContain('Trombosit: 95.000 /uL (Rendah)');
      expect(text).toContain('[A] ASSESSMENT (Penilaian Klinis):');
      expect(text).toContain('Demam Berdarah Dengue');
      expect(text).toContain('A91');
      expect(text).toContain('[P] PLAN (Rencana & Tindak Lanjut):');
      expect(text).toContain('RSUD Tarakan');
      expect(text).toContain('Hash SHA-256: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    });
  });
});
