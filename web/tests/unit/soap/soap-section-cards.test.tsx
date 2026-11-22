import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { SoapSubjectiveCard } from '@/presentation/soap/soap-subjective-card';
import { SoapObjectiveCard } from '@/presentation/soap/soap-objective-card';
import { SoapAssessmentCard } from '@/presentation/soap/soap-assessment-card';
import { SoapPlanCard } from '@/presentation/soap/soap-plan-card';

describe('SOAP Section Cards Component Tests', () => {
  describe('SoapSubjectiveCard', () => {
    it('renders subjective data including chief complaint, pain scale, and duration', () => {
      const html = renderToString(
        <SoapSubjectiveCard
          subjective={{
            chiefComplaint: 'Nyeri dada kiri menjalar ke punggung',
            durationDays: 2,
            painScale: 7,
            consultationSummary: 'Pasien mengeluhkan sesak napas dan keringat dingin sejak kemarin.',
          }}
        />,
      );

      expect(html).toContain('Subjektif');
      expect(html).toContain('Nyeri dada kiri menjalar ke punggung');
      expect(html).toContain('7/10');
      expect(html).toContain('Nyeri Berat');
      expect(html).toContain('2 hari');
      expect(html).toContain('Pasien mengeluhkan sesak napas');
    });

    it('renders fallbacks when pain scale and duration are null', () => {
      const html = renderToString(
        <SoapSubjectiveCard
          subjective={{
            chiefComplaint: '',
            durationDays: null,
            painScale: null,
            consultationSummary: null,
          }}
        />,
      );

      expect(html).toContain('Belum tercatat');
    });
  });

  describe('SoapObjectiveCard', () => {
    it('renders lab, skin, wound findings and summary', () => {
      const html = renderToString(
        <SoapObjectiveCard
          objective={{
            summary: 'Tekanan darah 130/85 mmHg, SpO2 98%',
            labFindings: ['Hemoglobin: 14.2 g/dL (Normal)', 'Leukosit: 11.500 /uL (Tinggi)'],
            skinFindings: ['Perkiraan visual: Urtikaria', 'Tingkat risiko: Rendah'],
            woundFindings: ['Luka bakar derajat II', 'Tanda infeksi tidak tampak'],
          }}
        />,
      );

      expect(html).toContain('Objektif');
      expect(html).toContain('Tekanan darah 130/85 mmHg');
      expect(html).toContain('Temuan Laboratorium (LOINC)');
      expect(html).toContain('Hemoglobin: 14.2 g/dL');
      expect(html).toContain('Temuan Skrining Kulit Berbantuan AI');
      expect(html).toContain('Urtikaria');
      expect(html).toContain('Temuan Luka (WoundScan)');
      expect(html).toContain('Luka bakar derajat II');
    });

    it('renders empty fallback when no findings recorded', () => {
      const html = renderToString(
        <SoapObjectiveCard
          objective={{
            summary: '',
            labFindings: [],
            skinFindings: [],
            woundFindings: [],
          }}
        />,
      );

      expect(html).toContain('Belum ada hasil pemindaian atau temuan objektif yang tercatat.');
    });
  });

  describe('SoapAssessmentCard', () => {
    it('renders primary diagnoses, impression, and ICD-10 badges', () => {
      const html = renderToString(
        <SoapAssessmentCard
          assessment={{
            primaryDiagnoses: ['Acute Coronary Syndrome (Suspect)', 'Hypertension Stage 1'],
            icd10Codes: ['I20.0', 'I10'],
            clinicalImpression: 'Sindrom koroner akut dengan faktor risiko hipertensi primer.',
          }}
        />,
      );

      expect(html).toContain('Asesmen');
      expect(html).toContain('Acute Coronary Syndrome (Suspect)');
      expect(html).toContain('Hypertension Stage 1');
      expect(html).toContain('Sindrom koroner akut');
      expect(html).toContain('ICD-10: I20.0');
      expect(html).toContain('ICD-10: I10');
    });

    it('renders empty fallback when assessment is empty', () => {
      const html = renderToString(
        <SoapAssessmentCard
          assessment={{
            primaryDiagnoses: [],
            icd10Codes: [],
            clinicalImpression: '',
          }}
        />,
      );

      expect(html).toContain('Belum ada asesmen yang tercatat.');
    });
  });

  describe('SoapPlanCard', () => {
    it('renders referral recommendation, facility, first aid, and medications', () => {
      const html = renderToString(
        <SoapPlanCard
          plan={{
            referralRecommendation: 'Segera rujuk ke IGD RS Jantung terdekat.',
            nearestReferralFacility: 'RS Jantung Harapan Kita',
            firstAidAction: 'Posisikan semi-fowler, berikan oksigen jika tersedia.',
            suggestedMedications: ['ISDN 5mg sublingual', 'Aspirin kunyah 160-320mg'],
          }}
        />,
      );

      expect(html).toContain('Rencana');
      expect(html).toContain('Segera rujuk ke IGD RS Jantung terdekat.');
      expect(html).toContain('RS Jantung Harapan Kita');
      expect(html).toContain('Posisikan semi-fowler');
      expect(html).toContain('Panduan Obat Terverifikasi BPOM');
      expect(html).toContain('ISDN 5mg sublingual');
    });

    it('renders empty fallback when plan is empty', () => {
      const html = renderToString(
        <SoapPlanCard
          plan={{
            referralRecommendation: '',
            nearestReferralFacility: null,
            firstAidAction: '',
            suggestedMedications: [],
          }}
        />,
      );

      expect(html).toContain('Belum ada rencana tindak lanjut yang tercatat.');
    });
  });
});
