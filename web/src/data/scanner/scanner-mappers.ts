import {
  type BiomarkerStatus,
  type LabBiomarker,
  type LabScanResult,
  type SkinRiskCategory,
  type SkinScanResult,
  type WoundEmergencyLevel,
  type WoundScanResult,
  type SkinScanHistoryItem,
  type WoundScanHistoryItem,
} from '@/domain/entities/scanner';
import { mapClinicalCitation } from '@/data/chat/chat-mappers';

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function nullableString(value: unknown, field: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Kolom ${field} pada riwayat scan tidak valid.`);
  }
  return value.trim();
}

export function parseSkinScanHistory(value: unknown): SkinScanHistoryItem[] {
  if (!Array.isArray(value)) throw new Error('Respons riwayat DermaScan tidak valid.');
  return value.map((row) => {
    if (!isRecord(row)) throw new Error('Baris riwayat DermaScan tidak valid.');
    const risk = row.risk_level;
    if (
      typeof row.record_id !== 'string' || !row.record_id ||
      typeof row.predicted_class !== 'string' || !row.predicted_class ||
      typeof row.confidence !== 'number' || !Number.isFinite(row.confidence) ||
      row.confidence < 0 || row.confidence > 1 ||
      typeof risk !== 'string' || !['unknown', 'low', 'moderate', 'high', 'urgent'].includes(risk)
    ) throw new Error('Data riwayat DermaScan tidak lengkap.');
    return {
      recordId: row.record_id,
      predictedClass: row.predicted_class,
      confidence: row.confidence,
      riskLevel: risk as SkinRiskCategory,
      imageUrl: nullableString(row.image_url, 'image_url'),
      focusOverlayUrl: nullableString(row.focus_overlay_url, 'focus_overlay_url'),
      createdAt: nullableString(row.created_at, 'created_at'),
    };
  });
}

export function parseWoundScanHistory(value: unknown): WoundScanHistoryItem[] {
  if (!Array.isArray(value)) throw new Error('Respons riwayat WoundScan tidak valid.');
  return value.map((row) => {
    if (!isRecord(row)) throw new Error('Baris riwayat WoundScan tidak valid.');
    const level = row.emergency_level;
    if (
      typeof row.record_id !== 'string' || !row.record_id ||
      typeof row.wound_type !== 'string' || !row.wound_type ||
      typeof row.infection_signs !== 'boolean' ||
      (row.tetanus_risk != null && typeof row.tetanus_risk !== 'boolean') ||
      (level != null && (typeof level !== 'string' || !['green', 'yellow', 'red'].includes(level)))
    ) throw new Error('Data riwayat WoundScan tidak lengkap.');
    return {
      recordId: row.record_id,
      woundType: row.wound_type,
      infectionSigns: row.infection_signs,
      tetanusRisk: (row.tetanus_risk as boolean | null | undefined) ?? null,
      emergencyLevel: (level as WoundEmergencyLevel | null | undefined) ?? null,
      clinicalSummary: nullableString(row.clinical_summary, 'clinical_summary'),
      imageUrl: nullableString(row.image_url, 'image_url'),
      createdAt: nullableString(row.created_at, 'created_at'),
    };
  });
}

// Check PNG magic bytes: 0x89 0x50 0x4E 0x47 0x0D 0x0A 0x1A 0x0A
function isValidPngBase64(base64Str: string): boolean {
  try {
    const binary = atob(base64Str.replace(/\s+/g, ''));
    if (binary.length < 8) return false;
    const magic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    for (let i = 0; i < 8; i++) {
      if (binary.charCodeAt(i) !== magic[i]) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function parseLabScanResponse(res: unknown): LabScanResult {
  if (!isRecord(res)) {
    throw new Error('Respons LabScan tidak valid atau kosong.');
  }

  const rawBiomarkers = res.items;
  const totalTests = res.total_tests;
  const abnormalCount = res.abnormal_count;
  const panicCount = res.panic_count;
  const hasPanicValues = res.has_panic_alert;
  const summary = res.clinical_summary;
  const rawRecordIds = res.record_ids;

  if (
    !Array.isArray(rawBiomarkers) ||
    typeof totalTests !== 'number' ||
    totalTests < 0 ||
    totalTests !== rawBiomarkers.length ||
    typeof abnormalCount !== 'number' ||
    abnormalCount < 0 ||
    abnormalCount > totalTests ||
    typeof panicCount !== 'number' ||
    panicCount < 0 ||
    panicCount > abnormalCount ||
    typeof hasPanicValues !== 'boolean' ||
    typeof summary !== 'string' ||
    summary.trim().length === 0 ||
    !Array.isArray(rawRecordIds) ||
    rawRecordIds.some((id) => typeof id !== 'string' || id.trim().length === 0)
  ) {
    throw new Error(
      'Respons LabScan tidak lengkap. Hasil tidak dapat ditampilkan dengan aman.',
    );
  }

  const biomarkers: LabBiomarker[] = rawBiomarkers.map((raw) => {
    if (!isRecord(raw)) {
      throw new Error('Baris hasil LabScan memiliki format tidak valid.');
    }

    const name = raw.test_name;
    const code = raw.loinc_code;
    const value = raw.extracted_value;
    const unit = raw.unit;
    const status = raw.status;
    const isPanic = raw.is_panic;
    const refLow = raw.ref_min;
    const refHigh = raw.ref_max;

    if (
      typeof name !== 'string' ||
      name.trim().length === 0 ||
      typeof code !== 'string' ||
      code.trim().length === 0 ||
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      typeof unit !== 'string' ||
      unit.trim().length === 0 ||
      typeof status !== 'string' ||
      !['low', 'normal', 'high', 'panic'].includes(status.toLowerCase()) ||
      typeof isPanic !== 'boolean' ||
      isPanic !== (status.toLowerCase() === 'panic') ||
      typeof refLow !== 'number' ||
      typeof refHigh !== 'number' ||
      !Number.isFinite(refLow) ||
      !Number.isFinite(refHigh) ||
      refLow > refHigh
    ) {
      throw new Error('Nilai hasil LabScan tidak valid atau belum lengkap.');
    }

    return {
      testName: name.trim(),
      loincCode: code.trim(),
      value,
      unit: unit.trim(),
      status: status.toLowerCase() as BiomarkerStatus,
      refLow,
      refHigh,
    };
  });

  const panicAlerts = biomarkers
    .filter((b) => b.status === 'panic')
    .map((b) => `${b.testName}: ${b.value} ${b.unit}`);

  const actualAbnormalCount = biomarkers.filter((b) => b.status !== 'normal').length;

  if (
    hasPanicValues !== (panicAlerts.length > 0) ||
    panicCount !== panicAlerts.length ||
    abnormalCount !== actualAbnormalCount ||
    hasPanicValues !== (panicCount > 0)
  ) {
    throw new Error('Status nilai kritis LabScan tidak konsisten dengan hasilnya.');
  }

  const rawCitations = res.citations;
  if (!Array.isArray(rawCitations)) {
    throw new Error('Sitasi LabScan tidak valid.');
  }
  const citations = rawCitations.map(mapClinicalCitation);

  const rawGuidelines = res.cited_guidelines;
  const citedGuidelines = Array.isArray(rawGuidelines)
    ? rawGuidelines.filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
    : undefined;

  return {
    recordId: (rawRecordIds[0] as string | undefined) ?? null,
    biomarkers,
    hasPanicValues,
    panicAlerts,
    summary: summary.trim(),
    citations,
    citedGuidelines,
  };
}

export function parseSkinScanResponse(res: unknown): SkinScanResult {
  if (!isRecord(res)) {
    throw new Error('Respons analisis kulit tidak valid atau kosong.');
  }

  const rawAbcde = res.abcde;
  if (
    !isRecord(rawAbcde) ||
    typeof rawAbcde.asymmetry_detected !== 'boolean' ||
    typeof rawAbcde.border_irregular !== 'boolean' ||
    typeof rawAbcde.color_variation_count !== 'number' ||
    (rawAbcde.estimated_diameter_mm !== undefined &&
      rawAbcde.estimated_diameter_mm !== null &&
      typeof rawAbcde.estimated_diameter_mm !== 'number') ||
    (rawAbcde.evolving_signs !== undefined &&
      rawAbcde.evolving_signs !== null &&
      typeof rawAbcde.evolving_signs !== 'boolean')
  ) {
    throw new Error('Respons analisis kulit tidak memiliki penilaian ABCDE yang lengkap.');
  }

  const asymmetry = rawAbcde.asymmetry_detected as boolean;
  const borderIrregularity = rawAbcde.border_irregular as boolean;
  const colorVariationCount = rawAbcde.color_variation_count as number;
  const diameterRaw = rawAbcde.estimated_diameter_mm as number | null | undefined;
  const evolving = (rawAbcde.evolving_signs as boolean | null | undefined) ?? null;

  if (
    colorVariationCount < 0 ||
    (diameterRaw != null && (!Number.isFinite(diameterRaw) || diameterRaw < 0))
  ) {
    throw new Error('Respons analisis kulit memiliki nilai ABCDE yang tidak valid.');
  }

  const diameterGreaterThan6mm = diameterRaw != null ? diameterRaw > 6 : null;
  const positiveVisualFindings = [
    asymmetry,
    borderIrregularity,
    colorVariationCount > 1,
  ].filter(Boolean).length;

  const abcde = {
    asymmetry,
    borderIrregularity,
    colorVariegation: colorVariationCount > 1,
    diameterGreaterThan6mm,
    evolving,
    positiveVisualFindings,
  };

  const rawProbs = Array.isArray(res.class_probabilities) ? res.class_probabilities : [];
  const classProbabilities = rawProbs
    .filter(isRecord)
    .map((p) => ({
      classCode: typeof p.class_code === 'string' ? p.class_code : '',
      label: typeof p.label === 'string' ? p.label : '',
      probability: typeof p.probability === 'number' && Number.isFinite(p.probability) ? p.probability : 0,
    }));

  const recordId = res.record_id;
  const predictedClass = res.predicted_class;
  const confidenceValue = res.confidence;
  const riskLevel = res.risk_level;
  const visualDescription = res.visual_description;
  const recommendation = res.kemenkes_triage_guideline;
  const rawCitations = res.citations;

  if (
    typeof recordId !== 'string' ||
    recordId.trim().length === 0 ||
    typeof predictedClass !== 'string' ||
    predictedClass.trim().length === 0 ||
    typeof confidenceValue !== 'number' ||
    !Number.isFinite(confidenceValue) ||
    confidenceValue < 0 ||
    confidenceValue > 1 ||
    typeof riskLevel !== 'string' ||
    !['unknown', 'low', 'moderate', 'high', 'urgent'].includes(riskLevel.toLowerCase()) ||
    typeof visualDescription !== 'string' ||
    visualDescription.trim().length < 20 ||
    typeof recommendation !== 'string' ||
    recommendation.trim().length === 0 ||
    (rawCitations != null && !Array.isArray(rawCitations))
  ) {
    throw new Error('Respons analisis kulit tidak lengkap atau nilainya tidak valid.');
  }

  const citations = Array.isArray(rawCitations) ? rawCitations.map(mapClinicalCitation) : [];

  const rawOverlay = res.focus_overlay_base64 ?? res.gradcam_base64;
  const visualizationType = res.visualization_type;

  if (
    (rawOverlay != null && typeof rawOverlay !== 'string') ||
    (visualizationType != null && visualizationType !== 'approximate_focus_box')
  ) {
    throw new Error('Jenis anotasi fokus kulit tidak dikenal atau tidak valid.');
  }

  const overlayStr = typeof rawOverlay === 'string' && rawOverlay.trim().length > 0 ? rawOverlay.trim() : null;
  const focusOverlayBase64 = overlayStr && isValidPngBase64(overlayStr) ? overlayStr : null;

  return {
    recordId: recordId.trim(),
    predictedClass: predictedClass.trim(),
    label: predictedClass.trim(),
    confidence: confidenceValue,
    abcde,
    classProbabilities,
    riskCategory: riskLevel.toLowerCase() as SkinRiskCategory,
    visualDescription: visualDescription.trim(),
    recommendation: recommendation.trim(),
    focusOverlayBase64,
    citations,
  };
}

export function parseWoundScanResponse(res: unknown): WoundScanResult {
  if (!isRecord(res)) {
    throw new Error('Respons analisis luka tidak valid atau kosong.');
  }

  const rawSteps = res.first_aid_steps;
  const recordId = res.record_id;
  const woundType = res.wound_type;
  const healingPhase = res.healing_phase;
  const minValue = res.estimated_healing_min_days;
  const maxValue = res.estimated_healing_max_days;
  const infectionSigns = res.infection_signs;
  const tetanusRisk = res.tetanus_risk;
  const emergencyLevel = res.emergency_level;
  const clinicalSummary = res.clinical_summary;
  const rawCitations = res.citations;

  const noHealingEstimate = healingPhase === null && minValue === null && maxValue === null;
  const hasCompleteHealingEstimate =
    typeof healingPhase === 'string' &&
    ['inflammatory', 'proliferative', 'maturation'].includes(healingPhase) &&
    typeof minValue === 'number' &&
    minValue >= 0 &&
    typeof maxValue === 'number' &&
    maxValue >= minValue;

  if (
    typeof recordId !== 'string' ||
    recordId.trim().length === 0 ||
    typeof woundType !== 'string' ||
    woundType.trim().length === 0 ||
    !(noHealingEstimate || hasCompleteHealingEstimate) ||
    typeof infectionSigns !== 'boolean' ||
    typeof tetanusRisk !== 'boolean' ||
    typeof emergencyLevel !== 'string' ||
    !['green', 'yellow', 'red'].includes(emergencyLevel.toLowerCase()) ||
    !Array.isArray(rawSteps) ||
    typeof clinicalSummary !== 'string' ||
    clinicalSummary.trim().length === 0 ||
    (rawCitations != null && !Array.isArray(rawCitations))
  ) {
    throw new Error('Respons analisis luka tidak lengkap atau nilainya tidak valid.');
  }

  if (
    rawSteps.some(
      (step) =>
        !isRecord(step) ||
        typeof step.instruction !== 'string' ||
        typeof step.is_do_not !== 'boolean',
    )
  ) {
    throw new Error(
      'Respons analisis luka memiliki langkah pertolongan pertama yang tidak valid.',
    );
  }

  const dos = rawSteps
    .filter(isRecord)
    .filter((step) => step.is_do_not !== true)
    .map((step) => (step.instruction as string).trim())
    .filter((inst) => inst.length > 0);

  if (dos.length === 0) {
    throw new Error(
      'Respons analisis luka tidak menyertakan langkah pertolongan pertama.',
    );
  }

  const rawWarnings = res.anti_myth_warnings;
  if (
    !Array.isArray(rawWarnings) ||
    rawWarnings.some((w) => typeof w !== 'string')
  ) {
    throw new Error('Respons analisis luka tidak memiliki daftar peringatan yang valid.');
  }

  const donts = rawWarnings.map((w) => String(w).trim()).filter((w) => w.length > 0);
  const citations = Array.isArray(rawCitations) ? rawCitations.map(mapClinicalCitation) : [];

  const burnMatch = /derajat\s+(\d+)/i.exec(woundType);
  const burnDegreeStr = burnMatch?.[1];
  const burnDegree = burnDegreeStr ? parseInt(burnDegreeStr, 10) : null;

  return {
    recordId: recordId.trim(),
    woundType: woundType.trim(),
    label: woundType.trim(),
    burnDegree: Number.isFinite(burnDegree) ? burnDegree : null,
    healingPhase: typeof healingPhase === 'string' ? healingPhase : null,
    estimatedHealingMinDays: typeof minValue === 'number' ? minValue : null,
    estimatedHealingMaxDays: typeof maxValue === 'number' ? maxValue : null,
    estimatedHealingDays: typeof minValue === 'number' ? minValue : null,
    isInfected: infectionSigns,
    tetanusRisk,
    emergencyLevel: emergencyLevel.toLowerCase() as WoundEmergencyLevel,
    firstAid: {
      dos,
      donts,
      immediateCleanInstruction: dos[0] ?? '',
    },
    recommendation: clinicalSummary.trim(),
    citations,
  };
}
