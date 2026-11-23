import '../entities/doctor_handshake_entity.dart';
import '../repositories/i_doctor_handshake_repository.dart';

class CreateDoctorHandshakeUseCase {
  final IDoctorHandshakeRepository _repository;

  const CreateDoctorHandshakeUseCase(this._repository);

  Future<DoctorHandshakeSessionEntity> execute({
    required Map<String, dynamic> soapBundle,
  }) async {
    return _repository.createSession(soapBundle: soapBundle);
  }
}
