import 'patient_scan_summary_entity.dart';

class PatientProfileEntity {
  final String fullName;
  final String maskedNik;
  final String gender;
  final int? ageYears;

  const PatientProfileEntity({
    required this.fullName,
    required this.maskedNik,
    required this.gender,
    required this.ageYears,
  });
}

/// Satu pasang pertanyaan-jawaban wawancara (agar dokter tahu apa yang sudah ditanyakan).
class SoapQaEntity {
  final String question;
  final String answer;

  const SoapQaEntity({required this.question, required this.answer});
}

class SoapSubjectiveEntity {
  final String chiefComplaint;
  final int? durationDays;
  final int? painScale;
  final String? consultationSummary;

  /// interview | detection | scan | mixed | manual; kosong untuk catatan lama.
  final String sourceKind;
  final List<SoapQaEntity> qa;

  /// True bila keluhan belum diisi pasien (opsional untuk deteksi dini/pindai).
  final bool complaintPending;

  const SoapSubjectiveEntity({
    required this.chiefComplaint,
    required this.durationDays,
    required this.painScale,
    this.consultationSummary,
    this.sourceKind = '',
    this.qa = const [],
    this.complaintPending = false,
  });
}

class SoapExamMetricEntity {
  final String label;
  final String value;

  const SoapExamMetricEntity({required this.label, required this.value});
}

/// Satu tabel rincian butir tes (kolom + baris teks), sama dengan `answer_sheet` backend.
class SoapAnswerSectionEntity {
  final String title;
  final List<String> columns;
  final List<List<String>> rows;

  const SoapAnswerSectionEntity({
    required this.title,
    required this.columns,
    required this.rows,
  });
}

/// Satu baris tabel hasil lab (satu parameter).
class SoapLabRowEntity {
  final String name;
  final String value;
  final String unit;
  final String ref;
  final String statusLabel;

  /// normal | perhatian | segera | info
  final String level;

  const SoapLabRowEntity({
    required this.name,
    this.value = '',
    this.unit = '',
    this.ref = '',
    this.statusLabel = '',
    this.level = 'info',
  });
}

/// Satu hasil pemeriksaan terstruktur (satu tes atau pindai).
class SoapExamEntity {
  final String title;
  final String sourceType;
  final String capturedAt;

  /// normal | perhatian | segera | info
  final String status;
  final List<String> lines;
  final List<SoapExamMetricEntity> metrics;

  /// Rincian butir (butir, jawaban pasien, hasil) agar dokter tahu asal angka.
  final List<SoapAnswerSectionEntity> answerSheet;

  /// Penjelasan awam hasil scan kulit/luka (null bila bukan scan).
  final PatientScanSummaryEntity? plain;

  /// Foto scan (tautan sementara) agar dokter dapat memvalidasi.
  final String imageUrl;

  /// Tabel hasil lab per parameter (kosong bila bukan hasil lab).
  final List<SoapLabRowEntity> labRows;

  const SoapExamEntity({
    required this.title,
    this.sourceType = '',
    this.capturedAt = '',
    this.status = 'info',
    this.lines = const [],
    this.metrics = const [],
    this.answerSheet = const [],
    this.plain,
    this.imageUrl = '',
    this.labRows = const [],
  });
}

/// Satu butir ringkasan pemeriksaan (disusun server saat catatan dibuka).
class SoapOverviewItemEntity {
  final String title;
  final String level;
  final String text;

  const SoapOverviewItemEntity({
    required this.title,
    required this.level,
    required this.text,
  });
}

class SoapObjectiveEntity {
  final List<String> labFindings;
  final List<String> skinFindings;
  final List<String> woundFindings;
  final String summary;
  final List<SoapExamEntity> structured;
  final List<SoapOverviewItemEntity> overview;

  /// Alasan bagian ini kosong (wawancara AI: isinya sudah ada di keluhan).
  final String omittedReason;
  final String notes;

  const SoapObjectiveEntity({
    required this.labFindings,
    required this.skinFindings,
    required this.woundFindings,
    required this.summary,
    this.structured = const [],
    this.overview = const [],
    this.omittedReason = '',
    this.notes = '',
  });
}

class SoapAssessmentEntity {
  final List<String> primaryDiagnoses;
  final List<String> icd10Codes;
  final String clinicalImpression;

  const SoapAssessmentEntity({
    required this.primaryDiagnoses,
    required this.icd10Codes,
    required this.clinicalImpression,
  });
}

class SoapPlanEntity {
  final String referralRecommendation;
  final String? nearestReferralFacility;
  final List<String> suggestedMedications;
  final String firstAidAction;

  const SoapPlanEntity({
    required this.referralRecommendation,
    this.nearestReferralFacility,
    required this.suggestedMedications,
    required this.firstAidAction,
  });
}

/// Entri bertanggal di linimasa SOAP (setara `SoapEntry` web).
/// Dasar satu sumber data pada entri catatan ("mengapa catatan berisi demikian").
class SoapEntryBasisEntity {
  final String label;
  final String title;
  final String reason;
  final List<String> taken;
  final List<String> affects;
  final List<String> limits;

  const SoapEntryBasisEntity({
    required this.label,
    required this.title,
    required this.reason,
    this.taken = const [],
    this.affects = const [],
    this.limits = const [],
  });
}

class SoapEntryEntity {
  final String entryId;
  final String createdAt;
  final String subjectiveNarrative;
  final String objectiveNarrative;
  final String assessmentNarrative;
  final String planNarrative;
  final String aiStatus; // ai | fallback
  final String plainSummary;
  final List<SoapEntryBasisEntity> basis;

  /// Jenis sumber entri (`consultation`, `lab`, ...); setara `entry.sources` web.
  final List<String> sourceTypes;

  const SoapEntryEntity({
    required this.entryId,
    required this.createdAt,
    required this.subjectiveNarrative,
    required this.objectiveNarrative,
    required this.assessmentNarrative,
    required this.planNarrative,
    this.aiStatus = 'ai',
    this.plainSummary = '',
    this.basis = const [],
    this.sourceTypes = const [],
  });

  bool get isFallback => aiStatus == 'fallback';
}

class SoapRecordEntity {
  final String recordId;
  final String recordNumber;
  final List<String> regularMedications;
  final String unifiedSummary;
  final num version;
  final String aiStatus; // ai | fallback | template
  final List<SoapEntryEntity> entries;

  /// Bagian yang pernah diedit pasien: subjective | objective | assessment | plan.
  final List<String> editedSections;
  final String createdAt;
  final PatientProfileEntity patient;
  final SoapSubjectiveEntity subjective;
  final SoapObjectiveEntity objective;
  final SoapAssessmentEntity assessment;
  final SoapPlanEntity plan;
  final String digitalSignatureSha256;
  final String verificationQrUrl;
  final String permenkesStandard;

  const SoapRecordEntity({
    required this.recordId,
    required this.createdAt,
    required this.patient,
    required this.subjective,
    required this.objective,
    required this.assessment,
    required this.plan,
    required this.digitalSignatureSha256,
    required this.verificationQrUrl,
    required this.permenkesStandard,
    this.recordNumber = '',
    this.regularMedications = const [],
    this.unifiedSummary = '',
    this.version = 1,
    this.aiStatus = 'template',
    this.entries = const [],
    this.editedSections = const [],
  });

  bool get isFallback => aiStatus == 'fallback';

  Map<String, dynamic> toJsonBundle() {
    return {
      'record_id': recordId,
      'created_at': createdAt,
      'patient': {
        'full_name': patient.fullName,
        'masked_nik': patient.maskedNik,
        'gender': patient.gender,
        'age_years': patient.ageYears,
      },
      'subjective': {
        'chief_complaint': subjective.chiefComplaint,
        'duration_days': subjective.durationDays,
        'pain_scale': subjective.painScale,
        'consultation_summary': subjective.consultationSummary,
      },
      'objective': {
        'lab_findings': objective.labFindings,
        'skin_findings': objective.skinFindings,
        'wound_findings': objective.woundFindings,
        'summary': objective.summary,
      },
      'assessment': {
        'primary_diagnoses': assessment.primaryDiagnoses,
        'icd10_codes': assessment.icd10Codes,
        'clinical_impression': assessment.clinicalImpression,
      },
      'plan': {
        'referral_recommendation': plan.referralRecommendation,
        'nearest_referral_facility': plan.nearestReferralFacility,
        'suggested_medications': plan.suggestedMedications,
        'first_aid_action': plan.firstAidAction,
      },
      'digital_signature_sha256': digitalSignatureSha256,
      'permenkes_standard': permenkesStandard,
    };
  }
}

class SoapHistoryItemEntity {
  final String recordId;
  final String recordNumber;
  final String createdAt;
  final String chiefComplaint;
  final String clinicalSummary;
  final num version;
  final int entriesCount;

  const SoapHistoryItemEntity({
    required this.recordId,
    required this.recordNumber,
    required this.createdAt,
    required this.chiefComplaint,
    required this.clinicalSummary,
    this.version = 1,
    this.entriesCount = 0,
  });
}
