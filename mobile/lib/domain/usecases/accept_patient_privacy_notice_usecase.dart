import '../entities/patient_consent_entity.dart';
import '../repositories/i_patient_consent_repository.dart';

class AcceptPatientPrivacyNoticeUseCase {
  final IPatientConsentRepository _repository;

  const AcceptPatientPrivacyNoticeUseCase(this._repository);

  Future<PatientConsentEntity> getStatus() => _repository.getStatus();

  Future<PatientConsentEntity> accept(String noticeVersion) =>
      _repository.accept(noticeVersion);

  Future<void> withdraw() => _repository.withdraw();
}
