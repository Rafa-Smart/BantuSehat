import { describe, expect, it, vi } from 'vitest';
import { ScannerRepositoryImpl } from '@/data/scanner/scanner-repository-impl';
import type { ScannerClient } from '@/data/scanner/scanner-client';

describe('Scanner Contract Tests', () => {
  const validCitation = {
    source_title: 'KMK No. HK.01.07/MENKES/1186/2022',
    source_chapter: 'Panduan Praktik Klinis',
    page_number: 10,
    source_url: 'https://kemkes.go.id',
  };

  it('uploads lab document and returns parsed LabScanResult', async () => {
    const mockClient: ScannerClient = {
      listSkinHistory: vi.fn(),
      listWoundHistory: vi.fn(),
      uploadLabDocument: vi.fn().mockResolvedValue({
        total_tests: 1,
        abnormal_count: 0,
        panic_count: 0,
        has_panic_alert: false,
        clinical_summary: 'Parameter laboratorium dalam batas normal.',
        record_ids: ['rec-lab-999'],
        citations: [validCitation],
        items: [
          {
            test_name: 'Hemoglobin',
            loinc_code: '718-7',
            extracted_value: 15.0,
            unit: 'g/dL',
            status: 'normal',
            is_panic: false,
            ref_min: 13.0,
            ref_max: 17.0,
          },
        ],
      }),
      uploadSkinLesion: vi.fn(),
      uploadWoundImage: vi.fn(),
    };

    const repo = new ScannerRepositoryImpl(mockClient);
    const file = new File(['dummy'], 'lab.pdf', { type: 'application/pdf' });

    const result = await repo.uploadAndAnalyzeLabDocument({ file, gender: 'male', patientAgeYears: 34 });
    expect(result.recordId).toBe('rec-lab-999');
    expect(result.biomarkers[0]?.testName).toBe('Hemoglobin');
    expect(result.hasPanicValues).toBe(false);
    expect(mockClient.uploadLabDocument).toHaveBeenCalledWith(file, 'male', 34, undefined);
  });

  it('uploads skin lesion and returns parsed SkinScanResult', async () => {
    const mockClient: ScannerClient = {
      listSkinHistory: vi.fn(),
      listWoundHistory: vi.fn(),
      uploadLabDocument: vi.fn(),
      uploadSkinLesion: vi.fn().mockResolvedValue({
        record_id: 'rec-skin-888',
        predicted_class: 'bkl',
        confidence: 0.91,
        risk_level: 'low',
        visual_description: 'Tampak area cokelat dengan tepi cukup teratur pada foto.',
        kemenkes_triage_guideline: 'Keratosis seboroik jinak.',
        abcde: {
          asymmetry_detected: false,
          border_irregular: false,
          color_variation_count: 1,
          estimated_diameter_mm: 5.0,
          evolving_signs: false,
        },
        class_probabilities: [],
        citations: [],
      }),
      uploadWoundImage: vi.fn(),
    };

    const repo = new ScannerRepositoryImpl(mockClient);
    const file = new File(['img'], 'lesion.jpg', { type: 'image/jpeg' });

    const result = await repo.uploadAndAnalyzeSkinLesion({
      file,
      patientNotes: 'Tidak gatal',
      evolvingSigns: false,
    });

    expect(result.recordId).toBe('rec-skin-888');
    expect(result.predictedClass).toBe('bkl');
    expect(result.riskCategory).toBe('low');
    expect(mockClient.uploadSkinLesion).toHaveBeenCalledWith(
      file,
      'Tidak gatal',
      false,
      undefined,
      false,
    );
  });

  it('uploads wound image and returns parsed WoundScanResult', async () => {
    const mockClient: ScannerClient = {
      listSkinHistory: vi.fn(),
      listWoundHistory: vi.fn(),
      uploadLabDocument: vi.fn(),
      uploadSkinLesion: vi.fn(),
      uploadWoundImage: vi.fn().mockResolvedValue({
        record_id: 'rec-wound-777',
        wound_type: 'Luka Sayat',
        healing_phase: 'inflammatory',
        estimated_healing_min_days: 5,
        estimated_healing_max_days: 10,
        infection_signs: false,
        tetanus_risk: false,
        emergency_level: 'green',
        clinical_summary: 'Luka sayat bersih.',
        first_aid_steps: [
          { instruction: 'Cuci luka dengan air mengalir.', is_do_not: false },
        ],
        anti_myth_warnings: ['Jangan taburi kopi.'],
        citations: [],
      }),
    };

    const repo = new ScannerRepositoryImpl(mockClient);
    const file = new File(['img'], 'wound.png', { type: 'image/png' });

    const result = await repo.uploadAndAnalyzeWound({
      file,
      patientNotes: 'Luka pisau dapur',
    });

    expect(result.recordId).toBe('rec-wound-777');
    expect(result.emergencyLevel).toBe('green');
    expect(result.firstAid.dos).toEqual(['Cuci luka dengan air mengalir.']);
    expect(mockClient.uploadWoundImage).toHaveBeenCalledWith(
      file,
      'Luka pisau dapur',
      undefined,
      false,
    );
  });
});
