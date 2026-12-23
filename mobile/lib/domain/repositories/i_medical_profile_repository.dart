import '../entities/medical_profile_entity.dart';

abstract interface class IMedicalProfileRepository {
  Future<MedicalProfileEntity> get();

  Future<MedicalProfileEntity> update(Map<String, dynamic> payload);

  Future<void> skip();

  /// kind: allergy | condition | medication. Gagal → daftar kosong (seperti web).
  Future<List<String>> suggest(
    String kind, {
    String query = '',
    int limit = 12,
  });
}
