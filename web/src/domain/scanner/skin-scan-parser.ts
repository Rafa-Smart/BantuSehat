import { type SkinRiskCategory, type SkinScanResult } from '@/domain/entities/scanner';
import { mapClinicalCitation } from '@/domain/chat/chat-mappers';
import { isRecord } from '@/domain/scanner/scanner-parse-guards';
import { parseProfileRiskFlags } from '@/domain/scanner/scan-profile-flags';
import { parsePatientSummary } from '@/domain/scanner/patient-summary';
import { parseScanExplanation } from '@/domain/scanner/scan-explanation';
import { parseScanTrace } from '@/domain/scanner/scan-trace';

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
    profileRiskFlags: parseProfileRiskFlags(res.profile_risk_flags),
    analysisTrace: parseScanTrace(res.analysis_trace),
    explanation: parseScanExplanation(res.explanation),
    patientSummary: parsePatientSummary(res.patient_summary),
  };
}
