// Kontrak paritas pengurai hasil Pindai (LabScan, DermaScan, WoundScan).
// Web sumber kebenaran. Rekam ulang: RECORD_PARITY=1 npx vitest run tests/contract/parity/scanner-results.test.ts
// Flutter: mobile/test/parity/scanner_results_test.dart
import { describe, expect, it } from 'vitest';
import { parseLabScanResponse } from '@/domain/scanner/lab-scan-parser';
import { parseSkinScanHistory, parseWoundScanHistory } from '@/domain/scanner/scan-history-parsers';
import { parseSkinScanResponse } from '@/domain/scanner/skin-scan-parser';
import { parseWoundScanResponse } from '@/domain/scanner/wound-scan-parser';
import { loadParityCases } from './parity-fixtures';
import { recordParityCases } from './parity-recorder';

const RECORD = process.env.RECORD_PARITY === '1';

const attempt = (fn: () => unknown) => {
  try {
    return fn();
  } catch (e) {
    return { error: (e as Error).message };
  }
};

function lab(raw: unknown) {
  return attempt(() => {
    const r = parseLabScanResponse(raw);
    return {
      record_id: r.recordId,
      summary: r.summary,
      has_panic: r.hasPanicValues,
      panic_alerts: r.panicAlerts,
      cited_guidelines: r.citedGuidelines ?? [],
      citation_count: r.citations.length,
      reported_percentages: (r.reportedPercentages ?? []).map((p) => ({ test_name: p.testName, value: p.value })),
      biomarkers: r.biomarkers.map((b) => ({
        name: b.testName, code: b.loincCode, value: b.value, unit: b.unit, status: b.status,
        ref_low: b.refLow, ref_high: b.refHigh, description: b.description ?? null, reference_source: b.referenceSource ?? null,
      })),
    };
  });
}

function skin(raw: unknown) {
  return attempt(() => {
    const r = parseSkinScanResponse(raw);
    return {
      record_id: r.recordId, predicted_class: r.predictedClass, confidence: r.confidence, risk: r.riskCategory,
      visual_description: r.visualDescription, recommendation: r.recommendation,
      abcde: {
        asymmetry: r.abcde.asymmetry, border: r.abcde.borderIrregularity, color: r.abcde.colorVariegation,
        diameter_gt_6mm: r.abcde.diameterGreaterThan6mm, evolving: r.abcde.evolving, positive: r.abcde.positiveVisualFindings,
      },
      class_probabilities: r.classProbabilities.map((p) => ({ code: p.classCode, label: p.label, probability: p.probability })),
      has_overlay: r.focusOverlayBase64 !== null,
      citation_count: r.citations.length,
      profile_risk_flags: r.profileRiskFlags,
    };
  });
}

function wound(raw: unknown) {
  return attempt(() => {
    const r = parseWoundScanResponse(raw);
    return {
      record_id: r.recordId, wound_type: r.woundType, burn_degree: r.burnDegree, healing_phase: r.healingPhase,
      min_days: r.estimatedHealingMinDays, max_days: r.estimatedHealingMaxDays, infected: r.isInfected,
      tetanus: r.tetanusRisk, emergency: r.emergencyLevel, dos: r.firstAid.dos, donts: r.firstAid.donts,
      recommendation: r.recommendation, citation_count: r.citations.length, profile_risk_flags: r.profileRiskFlags,
    };
  });
}

const BIOMARKER = { test_name: ' Hemoglobin ', loinc_code: ' 718-7 ', extracted_value: 12, unit: ' g/dL ', status: 'normal', is_panic: false, ref_min: 12, ref_max: 15.5 };
const LAB = {
  items: [BIOMARKER], total_tests: 1, abnormal_count: 0, panic_count: 0, has_panic_alert: false,
  clinical_summary: '  Hasil dalam batas normal.  ', record_ids: ['lab-1'], citations: [],
};
const PANIC = { ...BIOMARKER, test_name: 'Kalium', loinc_code: '2823-3', extracted_value: 7, unit: 'mmol/L', status: 'PANIC', is_panic: true, ref_min: 3.5, ref_max: 5.1 };

const LAB_CASES = [
  { description: 'lab normal dipangkas', input: LAB },
  { description: 'lab nilai kritis bulat', input: { ...LAB, items: [PANIC], abnormal_count: 1, panic_count: 1, has_panic_alert: true } },
  { description: 'lab nilai desimal kritis', input: { ...LAB, items: [{ ...PANIC, extracted_value: 7.25 }], abnormal_count: 1, panic_count: 1, has_panic_alert: true } },
  { description: 'lab total tidak cocok ditolak', input: { ...LAB, total_tests: 2 } },
  { description: 'lab status kritis tidak konsisten ditolak', input: { ...LAB, has_panic_alert: true } },
  { description: 'lab rentang terbalik ditolak', input: { ...LAB, items: [{ ...BIOMARKER, ref_min: 20 }] } },
  {
    description: 'lab deskripsi, sumber rujukan, pedoman, persentase',
    input: {
      ...LAB,
      items: [{ ...BIOMARKER, description: '  Protein pembawa oksigen  ', reference_source: 'report' }],
      cited_guidelines: ['WHO 2024', '', 3, ' Kemenkes '],
      reported_percentages: [{ test_name: ' Neutrofil ', value: 62.5 }],
    },
  },
  { description: 'lab persentase tidak valid ditolak', input: { ...LAB, reported_percentages: [{ test_name: 'X', value: 120 }] } },
  { description: 'lab ringkasan kosong ditolak', input: { ...LAB, clinical_summary: '  ' } },
];

const SKIN = {
  record_id: ' skin-1 ', predicted_class: ' Nevus Melanositik ', confidence: 0.87, risk_level: 'LOW',
  visual_description: '  Lesi cokelat bulat dengan tepi rata dan warna seragam.  ', kemenkes_triage_guideline: ' Pantau tiap bulan. ',
  abcde: { asymmetry_detected: false, border_irregular: true, color_variation_count: 2, estimated_diameter_mm: 7.5, evolving_signs: null },
  class_probabilities: [{ class_code: 'nv', label: 'Nevus', probability: 0.87 }, { class_code: 'mel', probability: 'x' }, 'bukan objek'],
  citations: [],
};

const SKIN_CASES = [
  { description: 'kulit lengkap dipangkas', input: SKIN },
  { description: 'kulit tanpa diameter', input: { ...SKIN, abcde: { ...SKIN.abcde, estimated_diameter_mm: null, evolving_signs: true } } },
  { description: 'kulit tanpa ABCDE ditolak', input: { ...SKIN, abcde: null } },
  { description: 'kulit kepercayaan di luar 0-1 ditolak', input: { ...SKIN, confidence: 1.2 } },
  { description: 'kulit deskripsi terlalu pendek ditolak', input: { ...SKIN, visual_description: 'Pendek.' } },
  { description: 'kulit risiko tidak dikenal ditolak', input: { ...SKIN, risk_level: 'critical' } },
  { description: 'kulit overlay bukan PNG diabaikan', input: { ...SKIN, focus_overlay_base64: 'bm90LXBuZw==', visualization_type: 'approximate_focus_box' } },
  { description: 'kulit jenis anotasi tidak dikenal ditolak', input: { ...SKIN, visualization_type: 'gradcam' } },
  { description: 'kulit bendera profil', input: { ...SKIN, profile_risk_flags: ['immunocompromised', '', 4] } },
];

const WOUND = {
  record_id: ' w-1 ', wound_type: ' Luka Bakar Derajat 2 (Partial Thickness) ', healing_phase: 'inflammatory',
  estimated_healing_min_days: 10, estimated_healing_max_days: 21, infection_signs: false, tetanus_risk: false, emergency_level: 'GREEN',
  first_aid_steps: [{ instruction: ' Aliri air sejuk 20 menit ', is_do_not: false }, { instruction: 'Jangan pecahkan lepuh', is_do_not: true }, { instruction: '  ', is_do_not: false }],
  anti_myth_warnings: [' Jangan oles pasta gigi ', ''], clinical_summary: ' Luka bakar kecil. ', citations: [],
};

const WOUND_CASES = [
  { description: 'luka lengkap dipangkas', input: WOUND },
  { description: 'luka tanpa estimasi penyembuhan', input: { ...WOUND, healing_phase: null, estimated_healing_min_days: null, estimated_healing_max_days: null } },
  { description: 'luka estimasi sebagian ditolak', input: { ...WOUND, estimated_healing_max_days: null } },
  { description: 'luka tanpa langkah boleh ditolak', input: { ...WOUND, first_aid_steps: [{ instruction: 'x', is_do_not: true }] } },
  { description: 'luka peringatan bukan teks ditolak', input: { ...WOUND, anti_myth_warnings: [1] } },
  { description: 'luka level darurat tidak dikenal ditolak', input: { ...WOUND, emergency_level: 'purple' } },
  { description: 'luka bukan luka bakar', input: { ...WOUND, wound_type: 'Luka Sayat Dangkal' } },
];

const SKIN_ROW = { record_id: 's1', predicted_class: 'Nevus', confidence: 0.8, risk_level: 'low', image_url: ' https://x/y.jpg ', created_at: '2026-12-20T10:00:00Z' };
const WOUND_ROW = { record_id: 'w1', wound_type: 'Luka Bakar', infection_signs: false, tetanus_risk: null, emergency_level: 'green', clinical_summary: ' Ringan ' };

const SKIN_HISTORY_CASES = [
  { description: 'riwayat kulit valid', input: [SKIN_ROW, { ...SKIN_ROW, record_id: 's2', image_url: null }] },
  { description: 'riwayat kulit bukan array ditolak', input: { rows: [] } },
  { description: 'riwayat kulit risiko tidak dikenal ditolak', input: [{ ...SKIN_ROW, risk_level: 'LOW' }] },
  { description: 'riwayat kulit kepercayaan hilang ditolak', input: [{ ...SKIN_ROW, confidence: null }] },
  { description: 'riwayat kulit url kosong ditolak', input: [{ ...SKIN_ROW, image_url: '  ' }] },
];
const WOUND_HISTORY_CASES = [
  { description: 'riwayat luka valid', input: [WOUND_ROW, { ...WOUND_ROW, record_id: 'w2', emergency_level: null, tetanus_risk: true }] },
  { description: 'riwayat luka tanpa tanda infeksi ditolak', input: [{ ...WOUND_ROW, infection_signs: 'tidak' }] },
  { description: 'riwayat luka level tidak dikenal ditolak', input: [{ ...WOUND_ROW, emergency_level: 'RED' }] },
  { description: 'riwayat luka baris bukan objek ditolak', input: ['x'] },
];

const FEATURES = {
  skin_scan_history: {
    fn: (raw: unknown) => attempt(() => parseSkinScanHistory(raw).map((r) => ({
      record_id: r.recordId, predicted_class: r.predictedClass, confidence: r.confidence, risk: r.riskLevel,
      image_url: r.imageUrl, focus_overlay_url: r.focusOverlayUrl, created_at: r.createdAt,
    }))),
    cases: SKIN_HISTORY_CASES,
  },
  wound_scan_history: {
    fn: (raw: unknown) => attempt(() => parseWoundScanHistory(raw).map((r) => ({
      record_id: r.recordId, wound_type: r.woundType, infection: r.infectionSigns, tetanus: r.tetanusRisk,
      emergency: r.emergencyLevel, summary: r.clinicalSummary, image_url: r.imageUrl, created_at: r.createdAt,
    }))),
    cases: WOUND_HISTORY_CASES,
  },
  lab_scan_result: { fn: lab, cases: LAB_CASES },
  skin_scan_result: { fn: skin, cases: SKIN_CASES },
  wound_scan_result: { fn: wound, cases: WOUND_CASES },
};

describe('parity: scanner results', () => {
  for (const [feature, { fn, cases }] of Object.entries(FEATURES)) {
    if (RECORD) {
      it(`record ${feature}`, () => recordParityCases(feature, cases, fn));
      continue;
    }
    for (const c of loadParityCases(feature)) {
      it(`${feature}/${c.file}: ${c.description}`, () => {
        expect(fn(c.input)).toEqual(c.expected);
      });
    }
  }
});
