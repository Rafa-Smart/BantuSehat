/// Profil medis pasien (GET/PUT /profile/medical).
class MedicalProfileEntity {
  const MedicalProfileEntity({
    this.fullName = '',
    this.birthDate,
    this.gender,
    this.phone,
    this.emergencyContact,
    this.address,
    this.allergies = const [],
    this.chronicConditions = const [],
    this.regularMedications = const [],
    this.nik,
    this.needsOnboarding = false,
  });

  final String fullName;
  final String? birthDate;
  final String? gender; // male | female | null
  final String? phone;
  final String? emergencyContact;
  final String? address;
  final List<String> allergies;
  final List<String> chronicConditions;
  final List<String> regularMedications;
  final String? nik;
  final bool needsOnboarding;
}
