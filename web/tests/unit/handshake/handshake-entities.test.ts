import { describe, expect, it } from 'vitest';
import {
  formatSimpusSoapSummary,
  type ClinicalQuickSheetBundle,
} from '@/domain/entities/handshake';

describe('Doctor Handshake Domain Entities & Formatter', () => {
  it('formats comprehensive SOAP bundle into Permenkes No. 24/2022 SIMPUS clipboard format', () => {
    const bundle: ClinicalQuickSheetBundle = {
      patientInitials: 'R. H.',
      gender: 'Laki-laki',
      ageYears: 42,
      chiefComplaint: 'Nyeri dada kiri menjalar ke punggung sejak 2 jam',
      durationDays: 1,
      allergies: ['Penicillin'],
      vitals: {
        bloodPressure: '150/95',
        heartRate: 98,
        temperature: 36.8,
        oxygenSaturation: 97,
      },
      labResults: [
        {
          parameter: 'Troponin T',
          value: '0.12',
          unit: 'ng/mL',
          referenceRange: '< 0.01',
          isAbnormal: true,
        },
        {
          parameter: 'Hemoglobin',
          value: '14.5',
          unit: 'g/dL',
          referenceRange: '13.0 - 17.0',
          isAbnormal: false,
        },
      ],
      skinFindings: ['Eritema minimal dada kanan'],
      woundFindings: [],
      assessmentImpression: 'Susp. Acute Coronary Syndrome (NSTEMI vs UAP)',
      icd10Suggestions: [
        { code: 'I20.0', name: 'Unstable angina' },
        { code: 'I21.4', name: 'Non-ST elevation myocardial infarction' },
      ],
      planRecommendations: [
        'Tirah baring dan monitoring EKG serial',
        'Rujuk segera ke IGD RS dengan fasilitas kateterisasi',
      ],
    };

    const text = formatSimpusSoapSummary(bundle);

    expect(text).toContain('=== REKAM MEDIS ELEKTRONIK SOAP (PERMENKES NO. 24/2022) ===');
    expect(text).toContain('Pasien: R. H.');
    expect(text).toContain('Keterangan: Laki-laki, 42 thn');
    expect(text).toContain('[S - SUBJECTIVE]');
    expect(text).toContain('Keluhan Utama: Nyeri dada kiri menjalar ke punggung sejak 2 jam');
    expect(text).toContain('Riwayat Alergi: Penicillin');
    expect(text).toContain('[O - OBJECTIVE]');
    expect(text).toContain('TD: 150/95 mmHg | Nadi: 98 bpm | Suhu: 36.8 °C | SpO2: 97%');
    expect(text).toContain('* Troponin T: 0.12 ng/mL (Rujukan: < 0.01) [ABNORMAL]');
    expect(text).toContain('* Hemoglobin: 14.5 g/dL (Rujukan: 13.0 - 17.0)');
    expect(text).toContain('[A - ASSESSMENT]');
    expect(text).toContain('Kesan Klinis: Susp. Acute Coronary Syndrome (NSTEMI vs UAP)');
    expect(text).toContain('- I20.0: Unstable angina');
    expect(text).toContain('[P - PLAN]');
    expect(text).toContain('Rujuk segera ke IGD RS dengan fasilitas kateterisasi');
  });

  it('handles empty or minimal clinical bundle safely without throwing', () => {
    const minimal: ClinicalQuickSheetBundle = {
      patientInitials: 'Pasien X',
    };

    const text = formatSimpusSoapSummary(minimal);
    expect(text).toContain('Pasien: Pasien X');
    expect(text).toContain('Riwayat Alergi: Disangkal / Tidak ada');
    expect(text).toContain('[S - SUBJECTIVE]');
    expect(text).toContain('[O - OBJECTIVE]');
    expect(text).toContain('[A - ASSESSMENT]');
    expect(text).toContain('[P - PLAN]');
  });

  it('formats screening result into SIMPUS clipboard format when present', () => {
    const bundle: ClinicalQuickSheetBundle = {
      patientInitials: 'B. S.',
      chiefComplaint: 'Sering haus dan kencing malam hari',
      screeningResult: {
        moduleId: 'diabetes',
        moduleTitle: 'Skrining Risiko Diabetes Melitus Tipe 2',
        riskLevel: 'high',
        score: 16,
        title: 'Risiko Tinggi Diabetes Melitus Tipe 2',
        summary: 'Terdeteksi faktor risiko signifikan.',
        triggeredRules: [
          { ruleId: 'trias_3p_present', description: 'Gejala klasik Trias Diabetes', scoreImpact: 5 },
        ],
        redFlags: ['Luka kaki tidak kunjung sembuh > 2 minggu'],
      },
    };

    const text = formatSimpusSoapSummary(bundle);
    expect(text).toContain('[SKRINING TERPADU]');
    expect(text).toContain('Modul: Skrining Risiko Diabetes Melitus Tipe 2 (Risiko: HIGH, Skor: 16)');
    expect(text).toContain('Tanda Bahaya: Luka kaki tidak kunjung sembuh > 2 minggu');
    expect(text).toContain('* Gejala klasik Trias Diabetes (+5)');
  });
});
