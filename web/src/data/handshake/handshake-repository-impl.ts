import type {
  ClinicalQuickSheetBundle,
  HandshakeClaimResult,
  HandshakeCompleteResult,
  LabFindingItem,
  PrescriptionItem,
  ScreeningResultBundle,
} from '@/domain/entities/handshake';
import type { IHandshakeRepository } from '@/domain/repositories/handshake-repository';
import { DefaultHandshakeClient, type HandshakeClient } from './handshake-client';

function parseLabResults(raw: unknown): LabFindingItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const obj = (item && typeof item === 'object') ? (item as Record<string, unknown>) : {};
    return {
      parameter: String(obj.parameter || obj.name || 'Pemeriksaan'),
      value: String(obj.value ?? '-'),
      unit: String(obj.unit || ''),
      referenceRange: String(obj.reference_range || obj.referenceRange || '-'),
      isAbnormal: Boolean(obj.is_abnormal ?? obj.isAbnormal ?? false),
    };
  });
}

function parseScreeningResult(raw: unknown): ScreeningResultBundle | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const rulesRaw = Array.isArray(obj.triggered_rules || obj.triggeredRules)
    ? ((obj.triggered_rules || obj.triggeredRules) as unknown[])
    : [];
  const redFlagsRaw = Array.isArray(obj.red_flags || obj.redFlags)
    ? ((obj.red_flags || obj.redFlags) as unknown[])
    : [];

  return {
    moduleId: String(obj.module_id || obj.moduleId || ''),
    moduleTitle: String(obj.module_title || obj.moduleTitle || 'Modul Skrining'),
    riskLevel: String(obj.risk_level || obj.riskLevel || 'low'),
    score: typeof obj.score === 'number' ? obj.score : undefined,
    title: typeof obj.title === 'string' ? obj.title : undefined,
    summary: typeof obj.summary === 'string' ? obj.summary : undefined,
    triggeredRules: rulesRaw.map((r) => {
      const robj = (r && typeof r === 'object') ? (r as Record<string, unknown>) : {};
      return {
        ruleId: String(robj.rule_id || robj.ruleId || ''),
        description: String(robj.description || ''),
        scoreImpact:
          typeof robj.score_impact === 'number'
            ? robj.score_impact
            : typeof robj.scoreImpact === 'number'
              ? robj.scoreImpact
              : undefined,
      };
    }),
    redFlags: redFlagsRaw.map(String),
    answers:
      obj.answers && typeof obj.answers === 'object'
        ? (obj.answers as Record<string, unknown>)
        : undefined,
  };
}

export function parseClinicalBundle(raw: unknown): ClinicalQuickSheetBundle {
  const obj = (raw && typeof raw === 'object') ? (raw as Record<string, unknown>) : {};
  const vitalsObj = (obj.vitals && typeof obj.vitals === 'object') ? (obj.vitals as Record<string, unknown>) : undefined;

  return {
    patientInitials: String(obj.patient_initials || obj.patientInitials || 'Pasien'),
    ageYears: typeof obj.age === 'number'
      ? obj.age
      : typeof obj.age_years === 'number'
        ? obj.age_years
        : typeof obj.patient_age === 'number'
          ? obj.patient_age
          : null,
    gender: typeof obj.gender === 'string' ? obj.gender : null,
    subjective: typeof obj.subjective === 'string' ? obj.subjective : undefined,
    chiefComplaint: typeof obj.chief_complaint === 'string' ? obj.chief_complaint : undefined,
    durationDays: typeof obj.duration_days === 'number' ? obj.duration_days : null,
    allergies: Array.isArray(obj.allergies) ? obj.allergies.map(String) : [],
    vitals: vitalsObj
      ? {
          bloodPressure: typeof vitalsObj.blood_pressure === 'string' ? vitalsObj.blood_pressure : (typeof vitalsObj.bloodPressure === 'string' ? vitalsObj.bloodPressure : undefined),
          heartRate: typeof vitalsObj.heart_rate === 'number' ? vitalsObj.heart_rate : (typeof vitalsObj.heartRate === 'number' ? vitalsObj.heartRate : undefined),
          temperature: typeof vitalsObj.temperature === 'number' ? vitalsObj.temperature : undefined,
          oxygenSaturation: typeof vitalsObj.oxygen_saturation === 'number' ? vitalsObj.oxygen_saturation : (typeof vitalsObj.oxygenSaturation === 'number' ? vitalsObj.oxygenSaturation : undefined),
        }
      : undefined,
    labResults: parseLabResults(obj.lab_results || obj.labResults),
    skinFindings: Array.isArray(obj.skin_findings) ? obj.skin_findings.map(String) : [],
    woundFindings: Array.isArray(obj.wound_findings) ? obj.wound_findings.map(String) : [],
    assessmentImpression: typeof obj.assessment === 'string' ? obj.assessment : (typeof obj.clinical_impression === 'string' ? obj.clinical_impression : undefined),
    icd10Suggestions: Array.isArray(obj.icd10_suggestions)
      ? obj.icd10_suggestions.map((item) => {
          const icd = (item && typeof item === 'object') ? (item as Record<string, unknown>) : {};
          return { code: String(icd.code || ''), name: String(icd.name || '') };
        })
      : [],
    planRecommendations: Array.isArray(obj.plan_recommendations) ? obj.plan_recommendations.map(String) : [],
    rawSummary: typeof obj.summary === 'string' ? obj.summary : undefined,
    screeningResult: parseScreeningResult(obj.screening_result || obj.screeningResult),
  };
}

export class HandshakeRepositoryImpl implements IHandshakeRepository {
  constructor(private readonly client: HandshakeClient = new DefaultHandshakeClient()) {}

  async claim(handshakeId: string, pin: string): Promise<HandshakeClaimResult> {
    const raw = (await this.client.claimSession(handshakeId, pin)) as Record<string, unknown>;
    return {
      handshakeId: String(raw.handshake_id || handshakeId),
      sessionToken: String(raw.session_token || ''),
      soapBundle: parseClinicalBundle(raw.soap_bundle),
      expiresAt: String(raw.expires_at || ''),
    };
  }

  async complete(
    handshakeId: string,
    sessionToken: string,
    prescriptions: PrescriptionItem[],
    notes?: string,
  ): Promise<HandshakeCompleteResult> {
    const raw = (await this.client.completeSession(
      handshakeId,
      sessionToken,
      prescriptions.map((p) => ({
        medicine_name: p.medicineName,
        dosage: p.dosage,
        frequency: p.frequency,
        scheduled_times: p.scheduledTimes,
        duration_days: p.durationDays,
        notes: p.notes,
      })),
      notes,
    )) as Record<string, unknown>;

    return {
      handshakeId: String(raw.handshake_id || handshakeId),
      status: String(raw.status || 'completed'),
      completedAt: String(raw.completed_at || new Date().toISOString()),
    };
  }

  async getStatus(handshakeId: string): Promise<{ status: string; isExpired: boolean }> {
    const raw = (await this.client.fetchStatus(handshakeId)) as Record<string, unknown>;
    return {
      status: String(raw.status || 'pending'),
      isExpired: Boolean(raw.is_expired ?? false),
    };
  }
}
