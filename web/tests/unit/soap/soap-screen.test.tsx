import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { SoapScreen } from '@/presentation/soap/soap-screen';
import type { ISoapRepository } from '@/domain/repositories/soap-repository';

describe('SoapScreen Master Component', () => {
  const sampleRecord = {
    recordId: 'rec-001',
    recordNumber: 'RME-202611-0001',
    createdAt: '2026-11-23T10:00:00Z',
    patient: {
      fullName: 'Ahmad Dahlan',
      maskedNik: '3171**********12',
      gender: 'Laki-laki',
      ageYears: 45,
    },
    subjective: {
      chiefComplaint: 'Batuk kering dan demam 4 hari',
      durationDays: 4,
      painScale: 2,
      consultationSummary: 'Batuk tidak berdahak, tidak ada riwayat asma.',
    },
    objective: {
      labFindings: ['Leukosit: 8.200 /uL (Normal)'],
      skinFindings: [],
      woundFindings: [],
      summary: 'Suhu 37.8 C, Tekanan Darah 120/80 mmHg',
    },
    assessment: {
      primaryDiagnoses: ['Common Cold'],
      icd10Codes: ['J00'],
      clinicalImpression: 'Infeksi saluran pernapasan atas akut (ISPA).',
    },
    plan: {
      referralRecommendation: 'Istirahat cukup di rumah, perbanyak hidrasi.',
      nearestReferralFacility: 'Puskesmas Gambir',
      suggestedMedications: ['Paracetamol 500mg', 'Vitamin C 500mg'],
      firstAidAction: 'Minum air hangat dan kompres dahi bila demam tinggi.',
    },
    digitalSignatureSha256: 'c'.repeat(64),
    verificationQrUrl: 'https://satusehat.kemkes.go.id/verify/rec-001',
    legalDisclaimer: 'Standar Permenkes No. 24/2022 & UU PDP No. 27/2022.',
  };

  it('renders initial screen with header', () => {
    const mockRepo: ISoapRepository = {
      getSoapPreview: vi.fn().mockResolvedValue(sampleRecord),
      exportSoapDocument: vi.fn(),
    };

    const html = renderToString(<SoapScreen repository={mockRepo} />);
    expect(html).toContain('REKAM MEDIS ELEKTRONIK (RME)');
    expect(html).toContain('Catatan Medis S-O-A-P');
    expect(html).toContain('Tambah Catatan Keluhan / Observasi Baru ke Riwayat SOAP');
    expect(html).toContain('Susun SOAP Baru dari Semua Data');
    expect(html).toContain('Perbarui');
  });

  it('renders with custom coords or initialCoords provided', () => {
    const mockRepo: ISoapRepository = {
      getSoapPreview: vi.fn().mockResolvedValue(sampleRecord),
      exportSoapDocument: vi.fn(),
    };

    const html = renderToString(
      <SoapScreen
        repository={mockRepo}
        initialCoords={{ latitude: -7.25, longitude: 112.75 }}
      />,
    );
    expect(html).toContain('Catatan Medis S-O-A-P');
  });
});
