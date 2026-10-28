class SoapRecordModel {
  final String recordId;
  final String recordNumber;
  final String patientName;
  final String patientNikMasked;
  final int? patientAge;
  final String? patientGender;
  final String createdAt;
  final Map<String, dynamic> subjective;
  final Map<String, dynamic> objective;
  final Map<String, dynamic> assessment;
  final Map<String, dynamic> plan;
  final String integrityHashSha256;
  final String verificationUrl;
  final String legalDisclaimer;

  SoapRecordModel({
    required this.recordId,
    required this.recordNumber,
    required this.patientName,
    required this.patientNikMasked,
    this.patientAge,
    this.patientGender,
    required this.createdAt,
    required this.subjective,
    required this.objective,
    required this.assessment,
    required this.plan,
    required this.integrityHashSha256,
    required this.verificationUrl,
    required this.legalDisclaimer,
  });

  factory SoapRecordModel.fromJson(Map<String, dynamic> json) {
    return SoapRecordModel(
      recordId: json['record_id'] ?? '',
      recordNumber: json['record_number'] ?? 'RME-2026-0001',
      patientName: json['patient_name'] ?? 'Pasien Anonim',
      patientNikMasked: json['patient_nik_masked'] ?? '3171************',
      patientAge: json['patient_age'],
      patientGender: json['patient_gender'],
      createdAt: json['created_at'] ?? DateTime.now().toIso8601String(),
      subjective: Map<String, dynamic>.from(json['subjective'] ?? {}),
      objective: Map<String, dynamic>.from(json['objective'] ?? {}),
      assessment: Map<String, dynamic>.from(json['assessment'] ?? {}),
      plan: Map<String, dynamic>.from(json['plan'] ?? {}),
      integrityHashSha256: json['integrity_hash_sha256'] ?? '',
      verificationUrl: json['verification_url'] ?? '',
      legalDisclaimer: json['legal_disclaimer'] ?? '',
    );
  }
}
