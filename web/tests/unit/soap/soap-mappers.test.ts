import { describe, expect, it } from 'vitest';
import {
  parseSoapExportResponse,
  parseSoapPreviewResponse,
  summarizeSkinFindings,
  summarizeWoundFindings,
} from '@/data/soap/soap-mappers';

describe('soap-mappers', () => {
  const sampleValidHash =
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

  const sampleValidPreviewJson = {
    record_id: 'rec-12345',
    record_number: 'RME-202611-0089',
    created_at: '2026-11-23T10:30:00Z',
    patient_name: 'Budi Santoso',
    patient_nik_masked: '3171**********01',
    patient_age: 34,
    patient_gender: 'Laki-laki',
    subjective: {
      chief_complaint: 'Demam tinggi dan nyeri sendi sejak 3 hari lalu',
      duration_days: 3,
      pain_scale: 6,
      consultation_summary: 'Pasien mengeluh demam mendadak disertai nyeri retro-orbital.',
    },
    objective: {
      lab_findings: ['Trombosit: 98.000 /uL (Trombositopenia)', 'Hematokrit: 46% (Meningkat)'],
      skin_findings: {
        predicted_class: 'Petechiae suspect',
        risk_level: 'Perlu Konfirmasi Klinis',
        confidence: 0.88,
        abcde_score: 'A: Asimetris ringan, B: Batas tegas, C: Kemerahan merata',
      },
      wound_findings: null,
      summary: 'Tekanan darah 110/70 mmHg, Nadi 88x/menit, Suhu 38.6 C',
    },
    assessment: {
      primary_diagnosis: {
        name: 'Dengue Fever with Warning Signs',
        icd10: 'A97.1',
      },
      clinical_impression: 'Kecurigaan klinis demam dengue dengan manifestasi perdarahan kulit.',
    },
    plan: {
      referral_recommendation: 'Segera rujuk ke IGD RSUD terdekat untuk pemantauan cairan.',
      nearest_referral_facility: {
        facility_name: 'RSUD Pasar Minggu',
      },
      suggested_medications: [
        'Paracetamol 500mg tiap 6 jam bila demam (Hindari NSAID/Aspirin)',
        'Oralit 200ml setiap kali buang air / dehidrasi',
      ],
      first_aid_action: 'Tirah baring total, hidrasi oral agresif 2-3 liter per hari.',
    },
    integrity_hash_sha256: sampleValidHash,
    verification_url: 'https://satusehat.kemkes.go.id/verify/rec-12345',
    legal_disclaimer:
      'Dokumen RME ini dihasilkan secara otomatis sesuai Permenkes No. 24/2022 dan UU PDP No. 27/2022.',
  };

  describe('summarizeSkinFindings', () => {
    it('returns empty array if null or undefined', () => {
      expect(summarizeSkinFindings(null)).toEqual([]);
      expect(summarizeSkinFindings(undefined)).toEqual([]);
    });

    it('returns formatted skin summary if valid object provided', () => {
      const summary = summarizeSkinFindings({
        predicted_class: 'Melanocytic Nevus',
        risk_level: 'Rendah',
        confidence: 0.94,
        abcde_score: 'Borders regular',
      });
      expect(summary).toHaveLength(3);
      expect(summary[0]).toContain('Melanocytic Nevus');
      expect(summary[1]).toContain('Rendah');
      expect(summary[2]).toContain('Borders regular');
    });

    it('throws error if confidence is invalid or out of range', () => {
      expect(() =>
        summarizeSkinFindings({
          predicted_class: 'Melanoma',
          risk_level: 'Tinggi',
          confidence: 1.5,
        }),
      ).toThrow('Temuan DermaScan dalam SOAP tidak lengkap.');
    });
  });

  describe('summarizeWoundFindings', () => {
    it('returns empty array if null or undefined', () => {
      expect(summarizeWoundFindings(null)).toEqual([]);
      expect(summarizeWoundFindings(undefined)).toEqual([]);
    });

    it('returns structured summary lines with infection and tetanus warnings', () => {
      const summary = summarizeWoundFindings({
        wound_type: 'Luka Sayat Bersih',
        healing_phase: 'Proliferasi',
        estimated_days: '5-7 hari',
        infection_signs: false,
        tetanus_risk: true,
      });
      expect(summary).toHaveLength(5);
      expect(summary[0]).toContain('Luka Sayat Bersih');
      expect(summary[3]).toContain('Tanda infeksi tidak tampak');
      expect(summary[4]).toContain('Pencegahan tetanus');
    });

    it('throws error if woundType is missing', () => {
      expect(() => summarizeWoundFindings({})).toThrow('Temuan WoundScan dalam SOAP tidak lengkap.');
    });
  });

  describe('parseSoapPreviewResponse', () => {
    it('successfully parses and normalizes complete preview payload', () => {
      const record = parseSoapPreviewResponse(sampleValidPreviewJson);

      expect(record.recordId).toBe('rec-12345');
      expect(record.recordNumber).toBe('RME-202611-0089');
      expect(record.createdAt).toBe('2026-11-23T10:30:00Z');
      expect(record.patient.fullName).toBe('Budi Santoso');
      expect(record.patient.maskedNik).toBe('3171**********01');
      expect(record.patient.gender).toBe('Laki-laki');
      expect(record.patient.ageYears).toBe(34);

      expect(record.subjective.chiefComplaint).toContain('Demam tinggi');
      expect(record.subjective.durationDays).toBe(3);
      expect(record.subjective.painScale).toBe(6);

      expect(record.objective.labFindings).toHaveLength(2);
      expect(record.objective.skinFindings).toHaveLength(3);
      expect(record.objective.woundFindings).toHaveLength(0);
      expect(record.objective.summary).toContain('110/70 mmHg');

      expect(record.assessment.primaryDiagnoses).toEqual(['Dengue Fever with Warning Signs']);
      expect(record.assessment.icd10Codes).toEqual(['A97.1']);
      expect(record.assessment.clinicalImpression).toContain('demam dengue');

      expect(record.plan.referralRecommendation).toContain('Segera rujuk ke IGD');
      expect(record.plan.nearestReferralFacility).toBe('RSUD Pasar Minggu');
      expect(record.plan.suggestedMedications).toHaveLength(2);

      expect(record.digitalSignatureSha256).toBe(sampleValidHash);
      expect(record.verificationQrUrl).toBe('https://satusehat.kemkes.go.id/verify/rec-12345');
      expect(record.legalDisclaimer).toContain('Permenkes No. 24/2022');
    });

    it('throws error if SHA-256 hash is invalid or missing', () => {
      const invalid = { ...sampleValidPreviewJson, integrity_hash_sha256: 'not-a-valid-hash' };
      expect(() => parseSoapPreviewResponse(invalid)).toThrow(
        'Respons SOAP tidak lengkap atau gagal validasi integritas hash SHA-256.',
      );
    });

    it('throws error if essential record fields are missing', () => {
      const invalid = { ...sampleValidPreviewJson, record_id: '' };
      expect(() => parseSoapPreviewResponse(invalid)).toThrow(
        'Respons SOAP tidak lengkap atau gagal validasi integritas hash SHA-256.',
      );
    });
  });

  describe('parseSoapExportResponse', () => {
    it('successfully validates and returns exported HTML document', () => {
      const raw = {
        record_id: 'rec-12345',
        content: '<!DOCTYPE html><html><head><title>RME</title></head><body>RME</body></html>',
        mime_type: 'text/html; charset=utf-8',
        filename: 'RME-rec-12345.html',
      };

      const doc = parseSoapExportResponse(raw, 'rec-12345');
      expect(doc.recordId).toBe('rec-12345');
      expect(doc.mimeType).toBe('text/html; charset=utf-8');
      expect(doc.filename).toBe('RME-rec-12345.html');
      expect(doc.content).toContain('<!DOCTYPE html>');
    });

    it('rejects if recordId does not match expectedRecordId', () => {
      const raw = {
        record_id: 'rec-different',
        content: '<!DOCTYPE html><html><body>Test</body></html>',
        mime_type: 'text/html',
        filename: 'rme.html',
      };
      expect(() => parseSoapExportResponse(raw, 'rec-12345')).toThrow(
        'Respons ekspor SOAP kosong, bukan HTML, atau tidak cocok dengan rekam medis.',
      );
    });

    it('rejects if filename contains path traversal attempt', () => {
      const raw = {
        record_id: 'rec-12345',
        content: '<!DOCTYPE html><html><body>Test</body></html>',
        mime_type: 'text/html',
        filename: '../../secret.html',
      };
      expect(() => parseSoapExportResponse(raw, 'rec-12345')).toThrow(
        'Respons ekspor SOAP kosong, bukan HTML, atau tidak cocok dengan rekam medis.',
      );
    });

    it('rejects if content is not HTML doctype', () => {
      const raw = {
        record_id: 'rec-12345',
        content: '{ "json": true }',
        mime_type: 'text/html',
        filename: 'doc.html',
      };
      expect(() => parseSoapExportResponse(raw, 'rec-12345')).toThrow(
        'Respons ekspor SOAP kosong, bukan HTML, atau tidak cocok dengan rekam medis.',
      );
    });
  });
});
