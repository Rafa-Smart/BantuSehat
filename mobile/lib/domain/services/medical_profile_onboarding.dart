import '../entities/medical_profile_entity.dart';

/// Isian wizard profil medis (setara `MedicalProfileDraft` web).
class MedicalProfileDraft {
  const MedicalProfileDraft({
    this.fullName = '',
    this.birthDate = '',
    this.gender = '',
    this.phone = '',
    this.emergencyContact = '',
    this.address = '',
    this.allergies = const [],
    this.chronicConditions = const [],
    this.regularMedications = const [],
  });

  factory MedicalProfileDraft.fromProfile(MedicalProfileEntity p) =>
      MedicalProfileDraft(
        fullName: p.fullName,
        birthDate: p.birthDate ?? '',
        gender: p.gender ?? '',
        phone: p.phone ?? '',
        emergencyContact: p.emergencyContact ?? '',
        address: p.address ?? '',
        allergies: p.allergies,
        chronicConditions: p.chronicConditions,
        regularMedications: p.regularMedications,
      );

  final String fullName;
  final String birthDate; // yyyy-MM-dd atau kosong
  final String gender; // male | female | ''
  final String phone;
  final String emergencyContact;
  final String address;
  final List<String> allergies;
  final List<String> chronicConditions;
  final List<String> regularMedications;

  MedicalProfileDraft copyWith({
    String? fullName,
    String? birthDate,
    String? gender,
    String? phone,
    String? emergencyContact,
    String? address,
    List<String>? allergies,
    List<String>? chronicConditions,
    List<String>? regularMedications,
  }) => MedicalProfileDraft(
    fullName: fullName ?? this.fullName,
    birthDate: birthDate ?? this.birthDate,
    gender: gender ?? this.gender,
    phone: phone ?? this.phone,
    emergencyContact: emergencyContact ?? this.emergencyContact,
    address: address ?? this.address,
    allergies: allergies ?? this.allergies,
    chronicConditions: chronicConditions ?? this.chronicConditions,
    regularMedications: regularMedications ?? this.regularMedications,
  );
}

/// Port `hasAnyMedicalProfileField` web.
bool hasAnyMedicalProfileField(MedicalProfileDraft d) =>
    d.fullName.trim().isNotEmpty ||
    d.birthDate.trim().isNotEmpty ||
    d.gender.isNotEmpty ||
    d.phone.trim().isNotEmpty ||
    d.emergencyContact.trim().isNotEmpty ||
    d.address.trim().isNotEmpty ||
    d.allergies.isNotEmpty ||
    d.chronicConditions.isNotEmpty ||
    d.regularMedications.isNotEmpty;

String? _orNull(String value) {
  final trimmed = value.trim();
  return trimmed.isEmpty ? null : trimmed;
}

/// Port `buildMedicalProfileUpdatePayload` web.
Map<String, dynamic> buildMedicalProfileUpdatePayload(
  MedicalProfileDraft d, {
  String? nik,
}) => {
  'full_name': d.fullName.trim(),
  'birth_date': _orNull(d.birthDate),
  'gender': d.gender == 'male' || d.gender == 'female' ? d.gender : null,
  'address': _orNull(d.address),
  'phone': _orNull(d.phone),
  'emergency_contact': _orNull(d.emergencyContact),
  'allergies': d.allergies,
  'chronic_conditions': d.chronicConditions,
  'regular_medications': d.regularMedications,
  'nik': nik,
};
