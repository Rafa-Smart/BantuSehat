import '../../domain/entities/medical_profile_entity.dart';

String? _text(Object? v) => v is String ? v : null;

List<String> _list(Object? v) =>
    v is List ? List.unmodifiable(v.whereType<String>()) : const [];

MedicalProfileEntity mapMedicalProfile(Object? raw) {
  if (raw is! Map) throw const FormatException('Profil medis tidak valid.');
  final gender = raw['gender'];
  return MedicalProfileEntity(
    fullName: _text(raw['full_name']) ?? '',
    birthDate: _text(raw['birth_date']),
    gender: gender == 'male' || gender == 'female' ? gender as String : null,
    phone: _text(raw['phone']),
    emergencyContact: _text(raw['emergency_contact']),
    address: _text(raw['address']),
    allergies: _list(raw['allergies']),
    chronicConditions: _list(raw['chronic_conditions']),
    regularMedications: _list(raw['regular_medications']),
    nik: _text(raw['nik']),
    needsOnboarding: raw['needs_onboarding'] == true,
  );
}
