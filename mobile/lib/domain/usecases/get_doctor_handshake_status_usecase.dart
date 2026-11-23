import '../entities/doctor_handshake_entity.dart';
import '../repositories/i_doctor_handshake_repository.dart';

class GetDoctorHandshakeStatusUseCase {
  final IDoctorHandshakeRepository _repository;

  const GetDoctorHandshakeStatusUseCase(this._repository);

  Future<DoctorHandshakeStatusEntity> execute({
    required String handshakeId,
  }) async {
    return _repository.getStatus(handshakeId: handshakeId);
  }
}
