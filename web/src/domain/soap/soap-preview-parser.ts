import type {
  PatientProfile,
  SoapAssessment,
  SoapEntry,
  SoapObjective,
  SoapPlan,
  SoapRecord,
  SoapSubjective,
} from '@/domain/entities/soap';
import { parseDiagnosisCodes, parseDiagnosisNames, parseFacilityName, stringifyFindings } from './soap-field-parsers';
import { summarizeSkinFindings, summarizeWoundFindings } from './soap-findings';
import { parseExams, parseOverview, parseQa } from './soap-section-parsers';

function parsePatientProfile(
  data: Record<string, unknown>,
  rawPatient: Record<string, unknown>,
): PatientProfile {
  return {
    fullName:
      typeof rawPatient.full_name === 'string' && rawPatient.full_name.trim().length > 0
        ? rawPatient.full_name.trim()
        : typeof data.patient_name === 'string' && data.patient_name.trim().length > 0
          ? data.patient_name.trim()
          : 'Belum tercatat',
    maskedNik:
      typeof rawPatient.masked_nik === 'string' && rawPatient.masked_nik.trim().length > 0
        ? rawPatient.masked_nik.trim()
        : typeof data.patient_nik_masked === 'string' && data.patient_nik_masked.trim().length > 0
          ? data.patient_nik_masked.trim()
          : 'Belum tersedia',
    gender:
      typeof rawPatient.gender === 'string' && rawPatient.gender.trim().length > 0
        ? rawPatient.gender.trim()
        : typeof data.patient_gender === 'string' && data.patient_gender.trim().length > 0
          ? data.patient_gender.trim()
          : 'Belum tercatat',
    ageYears:
      typeof rawPatient.age_years === 'number'
        ? rawPatient.age_years
        : typeof data.patient_age === 'number'
          ? data.patient_age
          : null,
  };
}

function parseLatestMedicalProfile(
  rawLatest: Record<string, unknown> | null | undefined,
) {
  if (!rawLatest || typeof rawLatest !== 'object') return null;
  return {
    fullName: typeof rawLatest.full_name === 'string' && rawLatest.full_name.trim() ? rawLatest.full_name.trim() : null,
    ageYears: typeof rawLatest.age_years === 'number' ? rawLatest.age_years : null,
    gender: typeof rawLatest.gender === 'string' && rawLatest.gender.trim() ? rawLatest.gender.trim() : null,
    allergies: stringifyFindings(rawLatest.allergies),
    chronicConditions: stringifyFindings(rawLatest.chronic_conditions),
    regularMedications: stringifyFindings(rawLatest.regular_medications),
    address: typeof rawLatest.address === 'string' && rawLatest.address.trim() ? rawLatest.address.trim() : null,
    phone: typeof rawLatest.phone === 'string' && rawLatest.phone.trim() ? rawLatest.phone.trim() : null,
    emergencyContact: typeof rawLatest.emergency_contact === 'string' && rawLatest.emergency_contact.trim() ? rawLatest.emergency_contact.trim() : null,
    nik: typeof rawLatest.nik === 'string' && rawLatest.nik.trim() ? rawLatest.nik.trim() : null,
    avatarUrl: typeof rawLatest.avatar_url === 'string' && rawLatest.avatar_url.trim() ? rawLatest.avatar_url.trim() : null,
    updatedAt: typeof rawLatest.updated_at === 'string' && rawLatest.updated_at.trim() ? rawLatest.updated_at.trim() : null,
  };
}

function parseBasis(raw: unknown): SoapEntry['basis'] {
  if (!Array.isArray(raw)) return undefined;
  const rows = raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((row) => ({
      label: String(row.label ?? ''),
      title: String(row.title ?? ''),
      reason: String(row.reason ?? ''),
      taken: stringifyFindings(row.taken),
      affects: stringifyFindings(row.affects),
      limits: stringifyFindings(row.limits),
    }))
    .filter((row) => row.label && row.reason);
  return rows.length > 0 ? rows : undefined;
}

function parseSoapEntries(rawEntries: unknown[]): SoapEntry[] {
  return rawEntries
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((entry) => ({
      entryId: String(entry.entry_id ?? ''),
      createdAt: String(entry.created_at ?? ''),
      sources: Array.isArray(entry.sources)
        ? (entry.sources as SoapEntry['sources'])
        : [],
      subjectiveNarrative: String(entry.subjective_narrative ?? ''),
      objectiveNarrative: String(entry.objective_narrative ?? ''),
      assessmentNarrative: String(entry.assessment_narrative ?? ''),
      planNarrative: String(entry.plan_narrative ?? ''),
      evidenceRefs: stringifyFindings(entry.evidence_refs),
      aiStatus: String(entry.ai_status ?? 'ai'),
      completenessWarnings: stringifyFindings(entry.completeness_warnings),
      plainSummary: typeof entry.plain_summary === 'string' && entry.plain_summary.trim() ? entry.plain_summary.trim() : undefined,
      basis: parseBasis(entry.basis),
    }));
}

/** Ubah objek tanda vital menjadi baris "Label: nilai" yang mudah dibaca (bukan JSON mentah). */
export function formatVitalSigns(value: unknown): string {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return String(value ?? '');
  const lines: string[] = [];
  for (const [label, item] of Object.entries(value as Record<string, unknown>)) {
    if (item == null) continue;
    if (typeof item === 'object' && !Array.isArray(item)) {
      const inner = Object.values(item as Record<string, unknown>).filter((v) => v != null).map(String);
      if (inner.length > 0) lines.push(`${label}: ${inner.join(', ')}`);
    } else {
      lines.push(`${label}: ${String(item)}`);
    }
  }
  return lines.join('\n');
}

export function parseSoapPreviewResponse(raw: unknown): SoapRecord {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Format data pratinjau SOAP tidak valid.');
  }

  const data = raw as Record<string, unknown>;

  const recordId = typeof data.record_id === 'string' ? data.record_id.trim() : '';
  const recordNumber = typeof data.record_number === 'string' ? data.record_number.trim() : '';
  const createdAt = typeof data.created_at === 'string' ? data.created_at.trim() : '';
  const integrityHash =
    typeof data.integrity_hash_sha256 === 'string'
      ? data.integrity_hash_sha256.trim()
      : typeof data.digital_signature_sha256 === 'string'
        ? data.digital_signature_sha256.trim()
        : '';
  const disclaimer =
    typeof data.legal_disclaimer === 'string' ? data.legal_disclaimer.trim() : '';

  if (
    !recordId ||
    !recordNumber ||
    !createdAt ||
    !/^[a-fA-F0-9]{64}$/.test(integrityHash) ||
    !disclaimer ||
    typeof data.subjective !== 'object' ||
    typeof data.objective !== 'object' ||
    typeof data.assessment !== 'object' ||
    typeof data.plan !== 'object'
  ) {
    throw new Error('Respons SOAP tidak lengkap atau gagal validasi integritas hash SHA-256.');
  }

  const rawPatient = (data.patient as Record<string, unknown> | null) ?? {};
  const patient = parsePatientProfile(data, rawPatient);

  const rawSub = (data.subjective as Record<string, unknown> | null) ?? {};
  const subjective: SoapSubjective = {
    chiefComplaint:
      typeof rawSub.chief_complaint === 'string' && rawSub.chief_complaint.trim().length > 0
        ? rawSub.chief_complaint.trim()
        : 'Belum tercatat',
    durationDays: typeof rawSub.duration_days === 'number' ? rawSub.duration_days : null,
    painScale: typeof rawSub.pain_scale === 'number' ? rawSub.pain_scale : null,
    consultationSummary:
      typeof rawSub.consultation_summary === 'string' && rawSub.consultation_summary.trim().length > 0
        ? rawSub.consultation_summary.trim()
        : typeof rawSub.history_of_present_illness === 'string' && rawSub.history_of_present_illness.trim().length > 0
          ? rawSub.history_of_present_illness.trim()
          : null,
    allergies: stringifyFindings(rawSub.allergies),
    chronicConditions: stringifyFindings(rawSub.chronic_conditions),
    regularMedications: stringifyFindings(rawSub.regular_medications ?? data.regular_medications),
    sourceKind: typeof rawSub.source_kind === 'string' ? rawSub.source_kind : '',
    qa: parseQa(rawSub.qa),
    complaintPending: rawSub.complaint_pending === true,
  };

  const rawObj = (data.objective as Record<string, unknown> | null) ?? {};
  const objective: SoapObjective = {
    labFindings: stringifyFindings(rawObj.lab_findings),
    skinFindings: summarizeSkinFindings(rawObj.skin_findings),
    woundFindings: summarizeWoundFindings(rawObj.wound_findings),
    summary:
      typeof rawObj.summary === 'string'
        ? rawObj.summary.trim()
        : rawObj.vital_signs != null
          ? formatVitalSigns(rawObj.vital_signs)
          : '',
    structured: parseExams(rawObj.structured),
    overview: parseOverview(rawObj.overview),
    omittedReason: typeof rawObj.omitted_reason === 'string' ? rawObj.omitted_reason : '',
    notes: typeof rawObj.notes === 'string' ? rawObj.notes : '',
  };

  const rawAss = (data.assessment as Record<string, unknown> | null) ?? {};
  const assessment: SoapAssessment = {
    primaryDiagnoses: parseDiagnosisNames(rawAss.primary_diagnosis ?? rawAss.primary_diagnoses),
    icd10Codes: parseDiagnosisCodes(rawAss.primary_diagnosis ?? rawAss.primary_diagnoses),
    clinicalImpression:
      typeof rawAss.clinical_impression === 'string'
        ? rawAss.clinical_impression.trim()
        : typeof rawAss.clinical_summary === 'string'
          ? rawAss.clinical_summary.trim()
          : '',
  };

  const rawPlan = (data.plan as Record<string, unknown> | null) ?? {};
  const plan: SoapPlan = {
    referralRecommendation:
      typeof rawPlan.referral_recommendation === 'string'
        ? rawPlan.referral_recommendation.trim()
        : typeof rawPlan.doctor_instructions === 'string'
          ? rawPlan.doctor_instructions.trim()
          : '',
    nearestReferralFacility: parseFacilityName(
      rawPlan.nearest_referral_facility ?? rawPlan.referral_facility,
    ),
    suggestedMedications: stringifyFindings(rawPlan.suggested_medications ?? rawPlan.prescribed_medications),
    firstAidAction:
      typeof rawPlan.first_aid_action === 'string'
        ? rawPlan.first_aid_action.trim()
        : stringifyFindings(rawPlan.first_aid_and_care).join('\n'),
  };

  const verificationUrl =
    typeof data.verification_url === 'string'
      ? data.verification_url.trim()
      : typeof data.verification_qr_url === 'string'
        ? data.verification_qr_url.trim()
        : '';

  const rawLatest = data.latest_medical_profile as Record<string, unknown> | null | undefined;
  const latestMedicalProfile = parseLatestMedicalProfile(rawLatest);

  const rawOpts = data.share_options as Record<string, unknown> | null | undefined;
  const shareOptions = rawOpts && typeof rawOpts === 'object'
    ? {
        include_address: Boolean(rawOpts.include_address),
        include_phone: Boolean(rawOpts.include_phone),
        include_emergency_contact: Boolean(rawOpts.include_emergency_contact),
        include_nik: Boolean(rawOpts.include_nik),
      }
    : null;

  const rawEntries = Array.isArray(data.entries) ? data.entries : [];
  const entries = parseSoapEntries(rawEntries);

  return {
    recordId,
    recordNumber,
    createdAt,
    patient,
    subjective,
    objective,
    assessment,
    plan,
    digitalSignatureSha256: integrityHash,
    verificationQrUrl: verificationUrl,
    legalDisclaimer: disclaimer,
    latestMedicalProfile,
    shareOptions,
    entries,
    unifiedSummary: typeof data.unified_summary === 'string' ? data.unified_summary.trim() : '',
    version: typeof data.version === 'number' ? data.version : 1,
    regularMedications: stringifyFindings(data.regular_medications),
    aiStatus: typeof data.ai_status === 'string' ? data.ai_status : 'template',
    editedSections: Array.isArray(data.edited_sections) ? data.edited_sections.map(String) : [],
  };
}
