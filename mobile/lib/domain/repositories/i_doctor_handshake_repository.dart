import '../entities/doctor_handshake_entity.dart';

abstract class IDoctorHandshakeRepository {
  Future<DoctorHandshakeSessionEntity> createSession({
    required Map<String, dynamic> soapBundle,
  });

  Future<DoctorHandshakeStatusEntity> getStatus({
    required String handshakeId,
  });

  Future<Map<String, dynamic>> claimSession({
    required String handshakeId,
    required String pin,
  });

  Future<Map<String, dynamic>> completeSession({
    required String handshakeId,
    required String sessionToken,
    required List<Map<String, dynamic>> prescribedMedications,
    String? doctorNotes,
  });
}
