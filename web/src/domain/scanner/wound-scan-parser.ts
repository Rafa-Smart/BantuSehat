import { type WoundEmergencyLevel, type WoundScanResult } from '@/domain/entities/scanner';
import { mapClinicalCitation } from '@/domain/chat/chat-mappers';
import { isRecord } from '@/domain/scanner/scanner-parse-guards';
import { parseProfileRiskFlags } from '@/domain/scanner/scan-profile-flags';
import { parsePatientSummary } from '@/domain/scanner/patient-summary';
import { parseScanExplanation } from '@/domain/scanner/scan-explanation';
import { parseScanTrace } from '@/domain/scanner/scan-trace';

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
    profileRiskFlags: parseProfileRiskFlags(res.profile_risk_flags),
    analysisTrace: parseScanTrace(res.analysis_trace),
    explanation: parseScanExplanation(res.explanation),
    patientSummary: parsePatientSummary(res.patient_summary),
  };
}
