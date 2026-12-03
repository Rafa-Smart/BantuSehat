import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../domain/entities/doctor_handshake_entity.dart';
import '../../domain/repositories/i_doctor_handshake_repository.dart';

class DoctorHandshakeRepositoryImpl implements IDoctorHandshakeRepository {
  final ApiClient apiClient;

  DoctorHandshakeRepositoryImpl({required this.apiClient});

  static DoctorHandshakeSessionEntity parseCreateResponse(dynamic json) {
    if (json is! Map<String, dynamic>) {
      throw const FormatException('Respons pembuatan handshake tidak valid.');
    }
    final handshakeId = json['handshake_id']?.toString() ?? '';
    final pin = json['pin']?.toString() ?? '';
    final qrPayload = json['qr_payload']?.toString() ?? '';
    final rawWebReviewUrl = json['web_review_url']?.toString() ?? '';
    final parsedWebReviewUrl = Uri.tryParse(rawWebReviewUrl);
    final webReviewUrl =
        parsedWebReviewUrl != null && parsedWebReviewUrl.hasScheme
        ? rawWebReviewUrl
        : Uri.parse(ApiEndpoints.webBaseUrl)
              .resolve(rawWebReviewUrl)
              .toString();
    final expiresAtStr = json['expires_at']?.toString() ?? '';

    final expiresAt =
        DateTime.tryParse(expiresAtStr) ??
        DateTime.now().add(const Duration(minutes: 10));

    return DoctorHandshakeSessionEntity(
      handshakeId: handshakeId,
      pin: pin,
      qrPayload: qrPayload,
      webReviewUrl: webReviewUrl,
      expiresAt: expiresAt.toUtc(),
      status: 'pending',
    );
  }

  static DoctorHandshakeStatusEntity parseStatusResponse(dynamic json) {
    if (json is! Map<String, dynamic>) {
      throw const FormatException('Respons status handshake tidak valid.');
    }
    final handshakeId = json['handshake_id']?.toString() ?? '';
    final status = json['status']?.toString().toLowerCase() ?? 'pending';
    final isExpired = json['is_expired'] == true;
    final doctorNotes = json['doctor_notes']?.toString();

    final rxRaw = json['prescribed_medications'];
    final prescriptions = <PrescribedMedicationEntity>[];

    if (rxRaw is List) {
      for (final item in rxRaw) {
        if (item is Map<String, dynamic>) {
          final name = item['medicine_name']?.toString() ?? '';
          final dosage = item['dosage']?.toString() ?? '';
          final frequency = item['frequency']?.toString() ?? '';
          final timesRaw = item['scheduled_times'];
          final times = <String>[];
          if (timesRaw is List) {
            for (final t in timesRaw) {
              if (t != null && t.toString().isNotEmpty) {
                times.add(t.toString());
              }
            }
          }
          final durationDays = (item['duration_days'] is num)
              ? (item['duration_days'] as num).toInt()
              : 3;
          final notes = item['notes']?.toString();

          prescriptions.add(
            PrescribedMedicationEntity(
              medicineName: name,
              dosage: dosage,
              frequency: frequency,
              scheduledTimes: times,
              durationDays: durationDays,
              notes: notes,
            ),
          );
        }
      }
    }

    return DoctorHandshakeStatusEntity(
      handshakeId: handshakeId,
      status: status,
      isExpired: isExpired,
      prescribedMedications: prescriptions,
      doctorNotes: doctorNotes,
    );
  }

  @override
  Future<DoctorHandshakeSessionEntity> createSession({
    required Map<String, dynamic> soapBundle,
  }) async {
    final response = await apiClient.post(
      ApiEndpoints.handshakeCreate,
      authenticated: true,
      body: {'soap_bundle': soapBundle},
    );
    return parseCreateResponse(response);
  }

  @override
  Future<DoctorHandshakeStatusEntity> getStatus({
    required String handshakeId,
  }) async {
    final response = await apiClient.get(
      ApiEndpoints.handshakeStatus(handshakeId),
      authenticated: true,
    );
    return parseStatusResponse(response);
  }

  @override
  Future<Map<String, dynamic>> claimSession({
    required String handshakeId,
    required String pin,
  }) async {
    final response = await apiClient.post(
      ApiEndpoints.handshakeClaim,
      authenticated: false,
      body: {'handshake_id': handshakeId, 'pin': pin},
    );
    if (response is Map<String, dynamic>) {
      return response;
    }
    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }
    throw const FormatException('Respons klaim handshake tidak valid.');
  }

  @override
  Future<Map<String, dynamic>> completeSession({
    required String handshakeId,
    required String sessionToken,
    required List<Map<String, dynamic>> prescribedMedications,
    String? doctorNotes,
  }) async {
    final response = await apiClient.post(
      ApiEndpoints.handshakeComplete,
      authenticated: false,
      body: {
        'handshake_id': handshakeId,
        'session_token': sessionToken,
        'prescribed_medications': prescribedMedications,
        if (doctorNotes != null && doctorNotes.isNotEmpty)
          'doctor_notes': doctorNotes,
      },
    );
    if (response is Map<String, dynamic>) {
      return response;
    }
    if (response is Map) {
      return Map<String, dynamic>.from(response);
    }
    return const {'status': 'completed'};
  }
}
