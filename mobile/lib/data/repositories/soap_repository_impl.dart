import '../mappers/soap_evidence_mapper.dart' show stringifyFindings;
import '../mappers/soap_record_extras_mapper.dart';
import '../../domain/entities/soap_entity.dart';
import '../../domain/repositories/i_soap_repository.dart';
import '../datasources/medical_remote_datasource.dart';

class SoapRepositoryImpl implements ISoapRepository, ISoapHistoryRepository {
  final MedicalRemoteDataSource _remoteDataSource;

  SoapRepositoryImpl(this._remoteDataSource);

  static void validatePreviewResponse(Map<String, dynamic> response) {
    final recordId = response['record_id'];
    final recordNumber = response['record_number'];
    final createdAt = response['created_at'];
    final integrityHash = response['integrity_hash_sha256'];
    final disclaimer = response['legal_disclaimer'];
    if (recordId is! String ||
        recordId.trim().isEmpty ||
        recordNumber is! String ||
        recordNumber.trim().isEmpty ||
        createdAt is! String ||
        createdAt.trim().isEmpty ||
        integrityHash is! String ||
        !RegExp(r'^[a-fA-F0-9]{64}$').hasMatch(integrityHash) ||
        disclaimer is! String ||
        disclaimer.trim().isEmpty ||
        response['subjective'] is! Map<String, dynamic> ||
        response['objective'] is! Map<String, dynamic> ||
        response['assessment'] is! Map<String, dynamic> ||
        response['plan'] is! Map<String, dynamic>) {
      throw const FormatException(
        'Respons SOAP tidak lengkap atau gagal validasi integritas.',
      );
    }
    final patientName = response['patient_name'];
    final patientNik = response['patient_nik_masked'];
    if (patientName is! String ||
        patientName.trim().isEmpty ||
        patientNik is! String ||
        patientNik.trim().isEmpty) {
      throw const FormatException('Identitas minimum SOAP tidak valid.');
    }
  }

  static void validateExportResponse(
    Map<String, dynamic> response, {
    required String expectedRecordId,
  }) {
    final recordId = response['record_id'];
    final content = response['content'];
    final mimeType = response['mime_type'];
    final filename = response['filename'];
    if (recordId is! String ||
        recordId != expectedRecordId ||
        content is! String ||
        !content.trimLeft().toLowerCase().startsWith('<!doctype html') ||
        mimeType is! String ||
        mimeType.toLowerCase().split(';').first.trim() != 'text/html' ||
        filename is! String ||
        filename.trim().isEmpty ||
        filename.contains('/') ||
        filename.contains('\\') ||
        !filename.toLowerCase().endsWith('.html')) {
      throw const FormatException(
        'Respons ekspor SOAP kosong, bukan HTML, atau tidak cocok dengan rekam medis.',
      );
    }
  }

  @override
  Future<SoapRecordEntity> getSoapPreview({
    String? consultationId,
    double? latitude,
    double? longitude,
    String? manualNote,
  }) async {
    final res = await _remoteDataSource.getSoapPreview(
      consultationId: consultationId,
      latitude: latitude,
      longitude: longitude,
      manualNote: manualNote,
    );
    validatePreviewResponse(res);

    // Backend contract currently exposes patient fields at the response root.
    final rawPatient = res['patient'] as Map<String, dynamic>? ?? const {};
    final recordId = res['record_id']?.toString();
    final createdAt = res['created_at']?.toString();
    if (recordId == null ||
        recordId.trim().isEmpty ||
        createdAt == null ||
        createdAt.trim().isEmpty) {
      throw const FormatException(
        'Respons SOAP tidak memiliki ID dan waktu pembuatan yang valid.',
      );
    }
    final patient = PatientProfileEntity(
      fullName:
          rawPatient['full_name'] ?? res['patient_name'] ?? 'Belum tercatat',
      maskedNik:
          rawPatient['masked_nik'] ??
          res['patient_nik_masked'] ??
          'Belum tersedia',
      gender: rawPatient['gender'] ?? res['patient_gender'] ?? 'Belum tercatat',
      ageYears:
          (rawPatient['age_years'] as num?)?.toInt() ??
          (res['patient_age'] as num?)?.toInt(),
    );

    final rawSub = res['subjective'] as Map<String, dynamic>? ?? {};
    final subjective = SoapSubjectiveEntity(
      chiefComplaint: rawSub['chief_complaint'] ?? 'Belum tercatat',
      durationDays: (rawSub['duration_days'] as num?)?.toInt(),
      painScale: (rawSub['pain_scale'] as num?)?.toInt(),
      consultationSummary:
          rawSub['consultation_summary'] ??
          rawSub['history_of_present_illness'],
    );

    final rawObj = res['objective'] as Map<String, dynamic>? ?? {};
    final objective = SoapObjectiveEntity(
      labFindings: _stringifyFindings(rawObj['lab_findings']),
      skinFindings: summarizeSkinFindings(rawObj['skin_findings']),
      woundFindings: summarizeWoundFindings(rawObj['wound_findings']),
      summary: rawObj['summary'] ?? rawObj['vital_signs']?.toString() ?? '',
    );

    final rawAss = res['assessment'] as Map<String, dynamic>? ?? {};
    final assessment = SoapAssessmentEntity(
      primaryDiagnoses: _diagnosisNames(
        rawAss['primary_diagnosis'] ?? rawAss['primary_diagnoses'],
      ),
      icd10Codes: _diagnosisCodes(
        rawAss['primary_diagnosis'] ?? rawAss['primary_diagnoses'],
      ),
      clinicalImpression:
          rawAss['clinical_impression'] ?? rawAss['clinical_summary'] ?? '',
    );

    final rawPlan = res['plan'] as Map<String, dynamic>? ?? {};
    final plan = SoapPlanEntity(
      referralRecommendation:
          rawPlan['referral_recommendation'] ??
          rawPlan['doctor_instructions'] ??
          '',
      nearestReferralFacility: _facilityName(
        rawPlan['nearest_referral_facility'] ?? rawPlan['referral_facility'],
      ),
      suggestedMedications: _stringifyFindings(
        rawPlan['suggested_medications'] ?? rawPlan['prescribed_medications'],
      ),
      firstAidAction:
          rawPlan['first_aid_action'] ??
          _stringifyFindings(rawPlan['first_aid_and_care']).join('\n'),
    );

    final extras = mapSoapRecordExtras(res, stringify: stringifyFindings);
    return SoapRecordEntity(
      recordId: recordId,
      createdAt: createdAt,
      patient: patient,
      subjective: subjective,
      objective: objective,
      assessment: assessment,
      plan: plan,
      digitalSignatureSha256:
          res['integrity_hash_sha256'] ?? res['digital_signature_sha256'] ?? '',
      verificationQrUrl:
          res['verification_url'] ?? res['verification_qr_url'] ?? '',
      permenkesStandard:
          res['legal_disclaimer'] ??
          'Pratinjau otomatis; bukan rekam medis resmi.',
      recordNumber: extras.recordNumber,
      regularMedications: extras.regularMedications,
      unifiedSummary: extras.unifiedSummary,
      version: extras.version,
      aiStatus: extras.aiStatus,
      entries: extras.entries,
    );
  }

  @override
  Future<List<SoapHistoryItemEntity>> listSoapHistory() async {
    final response = await _remoteDataSource.getSoapHistory();
    final rawRecords = response['records'];
    if (rawRecords is! List) {
      throw const FormatException('Daftar riwayat SOAP tidak valid.');
    }
    return rawRecords
        .map((raw) {
          if (raw is! Map<String, dynamic>) {
            throw const FormatException('Ringkasan riwayat SOAP tidak valid.');
          }
          final recordId = raw['record_id'];
          final recordNumber = raw['record_number'];
          final createdAt = raw['created_at'];
          final chiefComplaint = raw['chief_complaint'];
          final clinicalSummary = raw['clinical_summary'];
          if (recordId is! String ||
              recordId.isEmpty ||
              recordNumber is! String ||
              recordNumber.isEmpty ||
              createdAt is! String ||
              DateTime.tryParse(createdAt) == null ||
              chiefComplaint is! String ||
              clinicalSummary is! String) {
            throw const FormatException('Data riwayat SOAP tidak lengkap.');
          }
          return SoapHistoryItemEntity(
            recordId: recordId,
            recordNumber: recordNumber,
            createdAt: createdAt,
            chiefComplaint: chiefComplaint,
            clinicalSummary: clinicalSummary,
          );
        })
        .toList(growable: false);
  }

  @override
  Future<SoapRecordEntity> loadSavedSoapRecord(String recordId) async {
    final response = await _remoteDataSource.getSavedSoapRecord(recordId);
    validatePreviewResponse(response);
    final rawPatient = response['patient'] as Map<String, dynamic>? ?? const {};
    final subjective = response['subjective'] as Map<String, dynamic>;
    final objective = response['objective'] as Map<String, dynamic>;
    final assessment = response['assessment'] as Map<String, dynamic>;
    final plan = response['plan'] as Map<String, dynamic>;
    final extras = mapSoapRecordExtras(response, stringify: stringifyFindings);
    return SoapRecordEntity(
      recordId: response['record_id'] as String,
      createdAt: response['created_at'] as String,
      patient: PatientProfileEntity(
        fullName:
            rawPatient['full_name'] ??
            response['patient_name'] ??
            'Belum tercatat',
        maskedNik:
            rawPatient['masked_nik'] ??
            response['patient_nik_masked'] ??
            'Belum tersedia',
        gender:
            rawPatient['gender'] ??
            response['patient_gender'] ??
            'Belum tercatat',
        ageYears:
            (rawPatient['age_years'] as num?)?.toInt() ??
            (response['patient_age'] as num?)?.toInt(),
      ),
      subjective: SoapSubjectiveEntity(
        chiefComplaint:
            subjective['chief_complaint']?.toString() ?? 'Belum tercatat',
        durationDays: (subjective['duration_days'] as num?)?.toInt(),
        painScale: (subjective['pain_scale'] as num?)?.toInt(),
        consultationSummary: subjective['history_of_present_illness']
            ?.toString(),
      ),
      objective: SoapObjectiveEntity(
        labFindings: _stringifyFindings(objective['lab_findings']),
        skinFindings: summarizeSkinFindings(objective['skin_findings']),
        woundFindings: summarizeWoundFindings(objective['wound_findings']),
        summary: objective['vital_signs']?.toString() ?? '',
      ),
      assessment: SoapAssessmentEntity(
        primaryDiagnoses: _diagnosisNames(assessment['primary_diagnosis']),
        icd10Codes: _diagnosisCodes(assessment['primary_diagnosis']),
        clinicalImpression: assessment['clinical_summary']?.toString() ?? '',
      ),
      plan: SoapPlanEntity(
        referralRecommendation: plan['doctor_instructions']?.toString() ?? '',
        nearestReferralFacility: _facilityName(plan['referral_facility']),
        suggestedMedications: _stringifyFindings(
          plan['prescribed_medications'],
        ),
        firstAidAction: _stringifyFindings(plan['first_aid_and_care'])
            .join('\n'),
      ),
      digitalSignatureSha256: response['integrity_hash_sha256'] as String,
      verificationQrUrl: response['verification_url']?.toString() ?? '',
      permenkesStandard: response['legal_disclaimer']?.toString() ?? '',
      recordNumber: extras.recordNumber,
      regularMedications: extras.regularMedications,
      unifiedSummary: extras.unifiedSummary,
      version: extras.version,
      aiStatus: extras.aiStatus,
      entries: extras.entries,
    );
  }

  @override
  Future<Map<String, dynamic>> exportSoap({
    required String recordId,
    String format = 'html',
  }) async {
    if (format != 'html') {
      throw const FormatException(
        'Format ekspor yang tersedia saat ini adalah HTML.',
      );
    }
    final response = await _remoteDataSource.exportSoap(
      recordId: recordId,
      format: format,
    );
    validateExportResponse(response, expectedRecordId: recordId);
    return response;
  }

  List<String> _stringifyFindings(dynamic value) {
    if (value is! List) return const [];
    return value
        .map((item) {
          if (item is Map) return item.values.join(': ');
          return item.toString();
        })
        .where((item) => item.trim().isNotEmpty)
        .toList();
  }

  static List<String> summarizeSkinFindings(dynamic value) {
    if (value == null) return const [];
    if (value is! Map<String, dynamic>) {
      throw const FormatException('Temuan DermaScan dalam SOAP tidak valid.');
    }
    final predictedClass = value['predicted_class'];
    final riskLevel = value['risk_level'];
    final confidence = value['confidence'];
    final abcde = value['abcde_score'];
    if (predictedClass is! String ||
        predictedClass.trim().isEmpty ||
        riskLevel is! String ||
        riskLevel.trim().isEmpty ||
        confidence is! num ||
        !confidence.toDouble().isFinite ||
        confidence < 0 ||
        confidence > 1 ||
        abcde is! String) {
      throw const FormatException('Temuan DermaScan dalam SOAP tidak lengkap.');
    }
    return [
      'Perkiraan visual model: ${predictedClass.trim()}',
      'Tingkat risiko skrining: ${riskLevel.trim()}',
      'Temuan ABCDE: ${abcde.trim().isEmpty ? 'Belum tercatat' : abcde.trim()}',
    ];
  }

  static List<String> summarizeWoundFindings(dynamic value) {
    if (value == null) return const [];
    if (value is! Map<String, dynamic>) {
      throw const FormatException('Temuan WoundScan dalam SOAP tidak valid.');
    }
    final woundType = value['wound_type'];
    final phase = value['healing_phase'];
    final estimatedDays = value['estimated_days'];
    final infectionSigns = value['infection_signs'];
    final tetanusAssessment = value['tetanus_risk'];
    if (woundType is! String ||
        woundType.trim().isEmpty ||
        phase is! String ||
        estimatedDays is! String ||
        (infectionSigns != null && infectionSigns is! bool) ||
        (tetanusAssessment != null && tetanusAssessment is! bool)) {
      throw const FormatException('Temuan WoundScan dalam SOAP tidak lengkap.');
    }
    final infectionText = switch (infectionSigns) {
      true => 'Model melihat tanda visual yang dapat sesuai infeksi; bukan diagnosis.',
      false => 'Tanda infeksi tidak tampak pada foto; infeksi tidak dapat disingkirkan.',
      _ => 'Status tanda infeksi belum tercatat.',
    };
    final tetanusText = switch (tetanusAssessment) {
      true => 'Pencegahan tetanus perlu dinilai tenaga kesehatan berdasarkan luka dan riwayat imunisasi.',
      false => 'Penilaian tetanus tidak dapat dipastikan dari foto.',
      _ => 'Penilaian tetanus belum tercatat.',
    };
    return [
      'Perkiraan pola luka: ${woundType.trim()}',
      'Fase penyembuhan: ${phase.trim().isEmpty ? 'Belum dapat dinilai dari satu foto' : phase.trim()}',
      'Lama pemulihan: ${estimatedDays.trim().isEmpty ? 'Belum diketahui' : estimatedDays.trim()}',
      infectionText,
      tetanusText,
    ];
  }

  List<String> _diagnosisNames(dynamic value) {
    if (value is Map) {
      final name = value['name']?.toString();
      return name == null || name.isEmpty ? const [] : [name];
    }
    if (value is List) {
      return value
          .map(
            (item) =>
                item is Map ? item['name']?.toString() ?? '' : item.toString(),
          )
          .where((item) => item.isNotEmpty)
          .toList();
    }
    return const [];
  }

  List<String> _diagnosisCodes(dynamic value) {
    if (value is Map) {
      final code = value['icd10']?.toString();
      return code == null || code.isEmpty ? const [] : [code];
    }
    if (value is List) {
      return value
          .map((item) => item is Map ? item['icd10']?.toString() ?? '' : '')
          .where((item) => item.isNotEmpty)
          .toList();
    }
    return const [];
  }

  String? _facilityName(dynamic value) {
    if (value is Map) {
      final name = value['facility_name'] ?? value['name'];
      return name?.toString();
    }
    return value?.toString();
  }
}
