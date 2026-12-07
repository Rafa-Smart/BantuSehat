import type {
  EvidenceItem,
  ExportedDocument,
  PatientProfile,
  SoapAssessment,
  SoapEntry,
  SoapEvidencePreview,
  SoapObjective,
  SoapPlan,
  SoapRecord,
  SoapSubjective,
} from '@/domain/entities/soap';

function stringifyFindings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (item && typeof item === 'object') {
        return Object.values(item as Record<string, unknown>)
          .filter((v) => v != null && String(v).trim().length > 0)
          .join(': ');
      }
      return String(item ?? '');
    })
    .filter((s) => s.trim().length > 0);
}

function parseDiagnosisNames(value: unknown): string[] {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    const name = obj.name != null ? String(obj.name).trim() : '';
    return name.length > 0 ? [name] : [];
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (item && typeof item === 'object') {
          return String((item as Record<string, unknown>).name ?? '').trim();
        }
        return String(item ?? '').trim();
      })
      .filter((n) => n.length > 0);
  }
  return [];
}

function parseDiagnosisCodes(value: unknown): string[] {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    const code = obj.icd10 != null ? String(obj.icd10).trim() : '';
    return code.length > 0 ? [code] : [];
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (item && typeof item === 'object') {
          return String((item as Record<string, unknown>).icd10 ?? '').trim();
        }
        return '';
      })
      .filter((c) => c.length > 0);
  }
  return [];
}

function parseFacilityName(value: unknown): string | null {
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const name = obj.facility_name ?? obj.name;
    return name != null ? String(name).trim() : null;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    return value.trim();
  }
  return null;
}

export function summarizeSkinFindings(value: unknown): string[] {
  if (value == null) return [];
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Temuan DermaScan dalam SOAP tidak valid.');
  }
  const obj = value as Record<string, unknown>;
  const predictedClass = typeof obj.predicted_class === 'string' ? obj.predicted_class.trim() : '';
  const riskLevel = typeof obj.risk_level === 'string' ? obj.risk_level.trim() : '';
  const confidence = typeof obj.confidence === 'number' ? obj.confidence : NaN;
  const abcde = typeof obj.abcde_score === 'string' ? obj.abcde_score.trim() : '';

  if (
    !predictedClass ||
    !riskLevel ||
    isNaN(confidence) ||
    !isFinite(confidence) ||
    confidence < 0 ||
    confidence > 1
  ) {
    throw new Error('Temuan DermaScan dalam SOAP tidak lengkap.');
  }

  return [
    `Perkiraan visual model: ${predictedClass}`,
    `Tingkat risiko skrining: ${riskLevel}`,
    `Temuan ABCDE: ${abcde.length > 0 ? abcde : 'Belum tercatat'}`,
  ];
}

export function summarizeWoundFindings(value: unknown): string[] {
  if (value == null) return [];
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Temuan WoundScan dalam SOAP tidak valid.');
  }
  const obj = value as Record<string, unknown>;
  const woundType = typeof obj.wound_type === 'string' ? obj.wound_type.trim() : '';
  const phase = typeof obj.healing_phase === 'string' ? obj.healing_phase.trim() : '';
  const estimatedDays = typeof obj.estimated_days === 'string' ? obj.estimated_days.trim() : '';
  const infectionSigns = obj.infection_signs;
  const tetanusAssessment = obj.tetanus_risk;

  if (
    !woundType ||
    (infectionSigns != null && typeof infectionSigns !== 'boolean') ||
    (tetanusAssessment != null && typeof tetanusAssessment !== 'boolean')
  ) {
    throw new Error('Temuan WoundScan dalam SOAP tidak lengkap.');
  }

  const infectionText =
    infectionSigns === true
      ? 'Model melihat tanda visual yang dapat sesuai infeksi; bukan diagnosis.'
      : infectionSigns === false
        ? 'Tanda infeksi tidak tampak pada foto; infeksi tidak dapat disingkirkan.'
        : 'Status tanda infeksi belum tercatat.';

  const tetanusText =
    tetanusAssessment === true
      ? 'Pencegahan tetanus perlu dinilai tenaga kesehatan berdasarkan luka dan riwayat imunisasi.'
      : tetanusAssessment === false
        ? 'Penilaian tetanus tidak dapat dipastikan dari foto.'
        : 'Penilaian tetanus belum tercatat.';

  return [
    `Perkiraan pola luka: ${woundType}`,
    `Fase penyembuhan: ${phase.length > 0 ? phase : 'Belum dapat dinilai dari satu foto'}`,
    `Lama pemulihan: ${estimatedDays.length > 0 ? estimatedDays : 'Belum diketahui'}`,
    infectionText,
    tetanusText,
  ];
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
  const patient: PatientProfile = {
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
          ? JSON.stringify(rawObj.vital_signs)
          : '',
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
  const latestMedicalProfile = rawLatest && typeof rawLatest === 'object'
    ? {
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
        updatedAt: typeof rawLatest.updated_at === 'string' && rawLatest.updated_at.trim() ? rawLatest.updated_at.trim() : null,
      }
    : null;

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
  const entries: SoapEntry[] = rawEntries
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
    }));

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
  };
}

export function parseSoapEvidencePreviewResponse(raw: unknown): SoapEvidencePreview {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Respons pratinjau data klinis tidak valid.');
  }
  const data = raw as Record<string, unknown>;
  const rawProfile = (data.profile ?? {}) as Record<string, unknown>;
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items: EvidenceItem[] = rawItems
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      sourceType: String(item.source_type ?? ''),
      sourceId: String(item.source_id ?? ''),
      capturedAt: String(item.captured_at ?? ''),
      title: String(item.title ?? ''),
      facts: (item.facts && typeof item.facts === 'object' ? item.facts : {}) as Record<string, unknown>,
      quality: item.quality === 'partial' ? 'partial' : 'complete',
      missing: stringifyFindings(item.missing),
    }));

  return {
    profile: {
      age: typeof rawProfile.age === 'number' ? rawProfile.age : null,
      gender: typeof rawProfile.gender === 'string' ? rawProfile.gender : null,
      allergies: stringifyFindings(rawProfile.allergies),
      chronic_conditions: stringifyFindings(rawProfile.chronic_conditions),
      regular_medications: stringifyFindings(rawProfile.regular_medications),
    },
    items,
    completeness: stringifyFindings(data.completeness),
  };
}

export function parseSoapExportResponse(raw: unknown, expectedRecordId?: string): ExportedDocument {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Respons ekspor SOAP dari server tidak valid.');
  }

  const data = raw as Record<string, unknown>;
  const recordId = typeof data.record_id === 'string' ? data.record_id.trim() : '';
  const content = typeof data.content === 'string' ? data.content : '';
  const mimeType = typeof data.mime_type === 'string' ? data.mime_type.trim() : '';
  const filename = typeof data.filename === 'string' ? data.filename.trim() : '';

  if (
    !recordId ||
    (expectedRecordId && recordId !== expectedRecordId) ||
    !content.trimStart().toLowerCase().startsWith('<!doctype html') ||
    mimeType.toLowerCase().split(';')[0]?.trim() !== 'text/html' ||
    !filename ||
    filename.includes('/') ||
    filename.includes('\\') ||
    !filename.toLowerCase().endsWith('.html')
  ) {
    throw new Error('Respons ekspor SOAP kosong, bukan HTML, atau tidak cocok dengan rekam medis.');
  }

  return {
    recordId,
    content,
    mimeType,
    filename,
  };
}
