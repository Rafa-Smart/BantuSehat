import '../../domain/entities/soap_entity.dart';
import '../../domain/repositories/i_soap_repository.dart';
import '../datasources/medical_remote_datasource.dart';

class SoapRepositoryImpl implements ISoapRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  SoapRepositoryImpl(this._remoteDataSource);

  @override
  Future<SoapRecordEntity> getSoapPreview({
    String userId = 'guest-patient-01',
    String? consultationId,
    double? latitude,
    double? longitude,
  }) async {
    final res = await _remoteDataSource.getSoapPreview(
      userId: userId,
      consultationId: consultationId,
      latitude: latitude,
      longitude: longitude,
    );

    final rawPatient = res['patient'] as Map<String, dynamic>? ?? {};
    final patient = PatientProfileEntity(
      id: rawPatient['id'] ?? userId,
      fullName: rawPatient['full_name'] ?? 'Pasien Tamu',
      maskedNik: rawPatient['masked_nik'] ?? '317101******0005',
      gender: rawPatient['gender'] ?? 'Laki-laki',
      ageYears: (rawPatient['age_years'] as num?)?.toInt() ?? 30,
    );

    final rawSub = res['subjective'] as Map<String, dynamic>? ?? {};
    final subjective = SoapSubjectiveEntity(
      chiefComplaint: rawSub['chief_complaint'] ?? 'Keluhan umum',
      durationDays: (rawSub['duration_days'] as num?)?.toInt() ?? 1,
      painScale: (rawSub['pain_scale'] as num?)?.toInt() ?? 0,
      consultationSummary: rawSub['consultation_summary'],
    );

    final rawObj = res['objective'] as Map<String, dynamic>? ?? {};
    final objective = SoapObjectiveEntity(
      labFindings: List<String>.from(rawObj['lab_findings'] ?? []),
      skinFindings: List<String>.from(rawObj['skin_findings'] ?? []),
      woundFindings: List<String>.from(rawObj['wound_findings'] ?? []),
      summary: rawObj['summary'] ?? '',
    );

    final rawAss = res['assessment'] as Map<String, dynamic>? ?? {};
    final assessment = SoapAssessmentEntity(
      primaryDiagnoses: List<String>.from(rawAss['primary_diagnoses'] ?? []),
      icd10Codes: List<String>.from(rawAss['icd10_codes'] ?? []),
      clinicalImpression: rawAss['clinical_impression'] ?? '',
    );

    final rawPlan = res['plan'] as Map<String, dynamic>? ?? {};
    final plan = SoapPlanEntity(
      referralRecommendation: rawPlan['referral_recommendation'] ?? '',
      nearestReferralFacility: rawPlan['nearest_referral_facility'],
      suggestedMedications: List<String>.from(rawPlan['suggested_medications'] ?? []),
      firstAidAction: rawPlan['first_aid_action'] ?? '',
    );

    return SoapRecordEntity(
      recordId: res['record_id'] ?? DateTime.now().millisecondsSinceEpoch.toString(),
      createdAt: res['created_at'] ?? DateTime.now().toIso8601String(),
      patient: patient,
      subjective: subjective,
      objective: objective,
      assessment: assessment,
      plan: plan,
      digitalSignatureSha256: res['digital_signature_sha256'] ?? '',
      verificationQrUrl: res['verification_qr_url'] ?? '',
      permenkesStandard: res['permenkes_standard'] ?? 'Permenkes No. 24/2022',
    );
  }

  @override
  Future<Map<String, dynamic>> exportSoap({
    required String recordId,
    String format = 'html',
  }) async {
    return await _remoteDataSource.exportSoap(
      recordId: recordId,
      format: format,
    );
  }
}
