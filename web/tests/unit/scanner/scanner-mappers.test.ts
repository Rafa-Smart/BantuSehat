import { describe, expect, it } from 'vitest';
import {
  parseLabScanResponse,
  parseSkinScanResponse,
  parseWoundScanResponse,
} from '@/data/scanner/scanner-mappers';

describe('Scanner Contract Mappers', () => {
  describe('parseLabScanResponse', () => {
    const validCitation = {
      source_title: 'KMK No. HK.01.07/MENKES/1186/2022',
      source_chapter: 'Panduan Praktik Klinis',
      page_number: 45,
      source_url: 'https://kemkes.go.id',
    };

    it('parses valid lab scan response with normal and panic biomarkers', () => {
      const raw = {
        total_tests: 2,
        abnormal_count: 1,
        panic_count: 1,
        has_panic_alert: true,
        clinical_summary: 'Ditemukan nilai kritis pada pemeriksaan Kalium Darah.',
        record_ids: ['lab-rec-001'],
        citations: [validCitation],
        cited_guidelines: ['KMK 1186/2022'],
        items: [
          {
            test_name: 'Hemoglobin',
            loinc_code: '718-7',
            extracted_value: 14.2,
            unit: 'g/dL',
            status: 'normal',
            is_panic: false,
            ref_min: 13.0,
            ref_max: 17.0,
          },
          {
            test_name: 'Kalium Darah',
            loinc_code: '2823-3',
            extracted_value: 6.8,
            unit: 'mEq/L',
            status: 'panic',
            is_panic: true,
            ref_min: 3.5,
            ref_max: 5.0,
          },
        ],
      };

      const result = parseLabScanResponse(raw);
      expect(result.recordId).toBe('lab-rec-001');
      expect(result.biomarkers).toHaveLength(2);
      expect(result.hasPanicValues).toBe(true);
      expect(result.panicAlerts).toEqual(['Kalium Darah: 6.8 mEq/L']);
      expect(result.summary).toContain('Kalium Darah');
      expect(result.citations).toHaveLength(1);
      expect(result.citedGuidelines).toEqual(['KMK 1186/2022']);
      expect(result.biomarkers[0]?.status).toBe('normal');
      expect(result.biomarkers[1]?.status).toBe('panic');
    });

    it('throws error when panic_count is inconsistent with panic items', () => {
      const inconsistentRaw = {
        total_tests: 1,
        abnormal_count: 1,
        panic_count: 1, // Inconsistent: panic_count is 1 but item is high, not panic
        has_panic_alert: true,
        clinical_summary: 'Ada nilai tinggi.',
        record_ids: ['lab-rec-002'],
        citations: [validCitation],
        items: [
          {
            test_name: 'Glukosa',
            loinc_code: '2345-7',
            extracted_value: 180,
            unit: 'mg/dL',
            status: 'high',
            is_panic: false,
            ref_min: 70,
            ref_max: 100,
          },
        ],
      };

      expect(() => parseLabScanResponse(inconsistentRaw)).toThrow(
        'Status nilai kritis LabScan tidak konsisten dengan hasilnya.',
      );
    });

    it('throws error when ref_min > ref_max', () => {
      const invalidRangeRaw = {
        total_tests: 1,
        abnormal_count: 0,
        panic_count: 0,
        has_panic_alert: false,
        clinical_summary: 'Ringkasan.',
        record_ids: ['lab-rec-003'],
        citations: [],
        items: [
          {
            test_name: 'Leukosit',
            loinc_code: '6690-2',
            extracted_value: 7000,
            unit: '/uL',
            status: 'normal',
            is_panic: false,
            ref_min: 10000,
            ref_max: 4000, // min > max
          },
        ],
      };

      expect(() => parseLabScanResponse(invalidRangeRaw)).toThrow(
        'Nilai hasil LabScan tidak valid atau belum lengkap.',
      );
    });
  });

  describe('parseSkinScanResponse', () => {
    // Valid 8-byte PNG header in Base64: \x89PNG\r\n\x1a\n
    // Binary bytes: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A] -> base64: "iVBORw0KGgo="
    const validPngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    it('parses valid skin scan response with ABCDE and valid PNG overlay', () => {
      const raw = {
        record_id: 'skin-rec-101',
        predicted_class: 'mel',
        confidence: 0.88,
        risk_level: 'urgent',
        visual_description: 'Tampak area berpigmen dengan warna bervariasi dan tepi tidak teratur.',
        kemenkes_triage_guideline: 'Rujuk segera ke dokter spesialis dermatologi.',
        abcde: {
          asymmetry_detected: true,
          border_irregular: true,
          color_variation_count: 2,
          estimated_diameter_mm: 7.5,
          evolving_signs: true,
        },
        class_probabilities: [
          { class_code: 'mel', label: 'Melanoma', probability: 0.88 },
          { class_code: 'nv', label: 'Melanocytic nevus', probability: 0.1 },
        ],
        focus_overlay_base64: validPngBase64,
        citations: [],
      };

      const result = parseSkinScanResponse(raw);
      expect(result.recordId).toBe('skin-rec-101');
      expect(result.riskCategory).toBe('urgent');
      expect(result.visualDescription).toContain('warna bervariasi');
      expect(result.abcde.asymmetry).toBe(true);
      expect(result.abcde.borderIrregularity).toBe(true);
      expect(result.abcde.colorVariegation).toBe(true);
      expect(result.abcde.diameterGreaterThan6mm).toBe(true);
      expect(result.abcde.evolving).toBe(true);
      expect(result.abcde.positiveVisualFindings).toBe(3);
      expect(result.classProbabilities).toHaveLength(2);
      expect(result.focusOverlayBase64).toBe(validPngBase64);
    });

    it('clears focus overlay if base64 does not match PNG magic bytes', () => {
      const invalidPngRaw = {
        record_id: 'skin-rec-102',
        predicted_class: 'nv',
        confidence: 0.94,
        risk_level: 'low',
        visual_description: 'Tampak area cokelat tunggal dengan tepi relatif teratur.',
        kemenkes_triage_guideline: 'Lesi jinak stabil.',
        abcde: {
          asymmetry_detected: false,
          border_irregular: false,
          color_variation_count: 1,
          estimated_diameter_mm: 4.0,
          evolving_signs: false,
        },
        class_probabilities: [],
        focus_overlay_base64: 'bm90IGEgcG5nIGZpbGU=', // "not a png file" in base64
        citations: [],
      };

      const result = parseSkinScanResponse(invalidPngRaw);
      expect(result.focusOverlayBase64).toBeNull();
    });

    it('throws error when ABCDE criteria is malformed', () => {
      const invalidAbcdeRaw = {
        record_id: 'skin-rec-103',
        predicted_class: 'bcc',
        confidence: 0.85,
        risk_level: 'moderate',
        kemenkes_triage_guideline: 'Konsultasi lanjutan.',
        abcde: {
          // missing asymmetry_detected
          border_irregular: false,
          color_variation_count: 0,
        },
        citations: [],
      };

      expect(() => parseSkinScanResponse(invalidAbcdeRaw)).toThrow(
        'Respons analisis kulit tidak memiliki penilaian ABCDE yang lengkap.',
      );
    });
  });

  describe('parseWoundScanResponse', () => {
    it('parses valid wound response, separating Dos and Donts and parsing burn degree', () => {
      const raw = {
        record_id: 'wound-rec-201',
        wound_type: 'Luka Bakar Derajat 2 Termal',
        healing_phase: 'proliferative',
        estimated_healing_min_days: 10,
        estimated_healing_max_days: 21,
        infection_signs: false,
        tetanus_risk: true,
        emergency_level: 'yellow',
        clinical_summary: 'Pertolongan pertama luka bakar derajat 2. Segera dinginkan dengan air bersih.',
        first_aid_steps: [
          { instruction: 'Dinginkan luka di bawah air mengalir 15-20 menit.', is_do_not: false },
          { instruction: 'Tutup dengan kassa steril yang dibasahi NaCl 0.9%.', is_do_not: false },
          { instruction: 'Jangan pecahkan lepuh yang terbentuk.', is_do_not: true },
        ],
        anti_myth_warnings: [
          'Jangan gunakan pasta gigi, kecap, atau mentega pada luka bakar.',
          'Jangan menempelkan es batu secara langsung pada luka.',
        ],
        citations: [],
      };

      const result = parseWoundScanResponse(raw);
      expect(result.recordId).toBe('wound-rec-201');
      expect(result.burnDegree).toBe(2);
      expect(result.emergencyLevel).toBe('yellow');
      expect(result.tetanusRisk).toBe(true);
      expect(result.firstAid.dos).toEqual([
        'Dinginkan luka di bawah air mengalir 15-20 menit.',
        'Tutup dengan kassa steril yang dibasahi NaCl 0.9%.',
      ]);
      expect(result.firstAid.donts).toEqual([
        'Jangan gunakan pasta gigi, kecap, atau mentega pada luka bakar.',
        'Jangan menempelkan es batu secara langsung pada luka.',
      ]);
      expect(result.firstAid.immediateCleanInstruction).toBe(
        'Dinginkan luka di bawah air mengalir 15-20 menit.',
      );
    });

    it('throws error when first_aid_steps has no positive do instructions', () => {
      const rawNoDos = {
        record_id: 'wound-rec-202',
        wound_type: 'Luka Lecet',
        healing_phase: null,
        estimated_healing_min_days: null,
        estimated_healing_max_days: null,
        infection_signs: false,
        tetanus_risk: false,
        emergency_level: 'green',
        clinical_summary: 'Luka lecet ringan.',
        first_aid_steps: [
          { instruction: 'Jangan garuk luka.', is_do_not: true },
        ],
        anti_myth_warnings: [],
        citations: [],
      };

      expect(() => parseWoundScanResponse(rawNoDos)).toThrow(
        'Respons analisis luka tidak menyertakan langkah pertolongan pertama.',
      );
    });
  });
});
