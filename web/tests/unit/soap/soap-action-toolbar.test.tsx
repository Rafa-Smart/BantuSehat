import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { SoapActionToolbar } from '@/presentation/soap/soap-action-toolbar';

describe('SoapActionToolbar Component', () => {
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
      chiefComplaint: 'Batuk kering dan demam',
      durationDays: 4,
      painScale: 2,
      consultationSummary: 'Batuk tidak berdahak.',
    },
    objective: {
      labFindings: [],
      skinFindings: [],
      woundFindings: [],
      summary: 'Suhu 37.8 C',
    },
    assessment: {
      primaryDiagnoses: ['Common Cold'],
      icd10Codes: ['J00'],
      clinicalImpression: 'Infeksi saluran pernapasan atas akut.',
    },
    plan: {
      referralRecommendation: 'Istirahat cukup di rumah.',
      nearestReferralFacility: 'Puskesmas Gambir',
      suggestedMedications: ['Paracetamol 500mg'],
      firstAidAction: 'Minum air hangat.',
    },
    digitalSignatureSha256: 'b'.repeat(64),
    verificationQrUrl: 'https://satusehat.kemkes.go.id',
    legalDisclaimer: 'Standar Permenkes 24/2022.',
  };

  it('renders quick action buttons for copy and export in idle state', () => {
    const html = renderToString(
      <SoapActionToolbar
        record={sampleRecord}
        onExport={vi.fn()}
        isExporting={false}
      />,
    );

    expect(html).toContain('Aksi Cepat Dokumen SOAP');
    expect(html).toContain('Salin Teks SOAP');
    expect(html).toContain('Ekspor Dokumen Resmi');
    expect(html).not.toContain('disabled=""');
  });

  it('renders loading state when isExporting is true', () => {
    const html = renderToString(
      <SoapActionToolbar
        record={sampleRecord}
        onExport={vi.fn()}
        isExporting={true}
      />,
    );

    expect(html).toContain('Menyiapkan Dokumen…');
    expect(html).toContain('disabled=""');
  });
});
