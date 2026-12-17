import '../entities/clinical_journey.dart';

/// Penyimpanan perjalanan klinis aktif per akun (paritas `writeActiveJourney` web).
abstract interface class IJourneyStorageRepository {
  Future<ClinicalJourney?> read(String userId);
  Future<void> write(String userId, ClinicalJourney journey);
  Future<void> clear(String userId);
}
