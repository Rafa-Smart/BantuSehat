import '../entities/patient_consent_entity.dart';

abstract class IPatientConsentRepository {
  Future<PatientConsentEntity> getStatus();
  Future<PatientConsentEntity> accept(String noticeVersion);
  Future<void> withdraw();
}
