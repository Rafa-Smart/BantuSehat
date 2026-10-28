class PatientProfileEntity {
  final String id;
  final String fullName;
  final String maskedNik;
  final String gender;
  final int ageYears;

  const PatientProfileEntity({
    required this.id,
    required this.fullName,
    required this.maskedNik,
    required this.gender,
    required this.ageYears,
  });
}

class SoapSubjectiveEntity {
  final String chiefComplaint;
  final int durationDays;
  final int painScale;
  final String? consultationSummary;

  const SoapSubjectiveEntity({
    required this.chiefComplaint,
    required this.durationDays,
    required this.painScale,
    this.consultationSummary,
  });
}

class SoapObjectiveEntity {
  final List<String> labFindings;
  final List<String> skinFindings;
  final List<String> woundFindings;
  final String summary;

  const SoapObjectiveEntity({
    required this.labFindings,
    required this.skinFindings,
    required this.woundFindings,
    required this.summary,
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

class SoapRecordEntity {
  final String recordId;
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
  });
}
