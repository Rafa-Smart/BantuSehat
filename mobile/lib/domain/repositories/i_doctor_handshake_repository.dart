import '../entities/doctor_handshake_entity.dart';

abstract class IDoctorHandshakeRepository {
  Future<DoctorHandshakeSessionEntity> createSession({
    required Map<String, dynamic> soapBundle,
  });

  Future<DoctorHandshakeStatusEntity> getStatus({
    required String handshakeId,
  });
}
