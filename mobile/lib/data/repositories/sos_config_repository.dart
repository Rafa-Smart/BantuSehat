import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../domain/repositories/i_sos_config_repository.dart';

export '../../domain/repositories/i_sos_config_repository.dart';

class SosConfigRepository implements ISosConfigRepository {
  final ApiClient apiClient;

  SosConfigRepository({required this.apiClient});

  @override
  Future<SosConfigData> getConfig() async {
    final res = await apiClient.get(ApiEndpoints.sosConfig, authenticated: true);
    if (res is Map<String, dynamic>) return SosConfigData.fromJson(res);
    throw const FormatException('Konfigurasi SOS tidak valid.');
  }

  @override
  Future<SosConfigData> upsertConfig({
    required List<SosEmergencyContactItem> contacts,
    required String messageTemplate,
    required bool includeLocation,
    required int countdownSeconds,
  }) async {
    final res = await apiClient.put(
      ApiEndpoints.sosConfig,
      body: {
        'emergency_contacts': contacts.map((c) => c.toPayload()).toList(),
        'sos_settings': {
          'message_template': messageTemplate,
          'include_location': includeLocation,
          'countdown_seconds': countdownSeconds.clamp(5, 10),
        },
      },
      authenticated: true,
    );
    if (res is Map<String, dynamic>) return SosConfigData.fromJson(res);
    throw const FormatException('Respons penyimpanan SOS tidak valid.');
  }

  @override
  Future<SosPhoneValidationResult> validatePhone(String phone) async {
    final res = await apiClient.post(
      ApiEndpoints.sosValidatePhone,
      body: {'phone': phone.trim()},
      authenticated: true,
    );
    if (res is Map<String, dynamic>) {
      return SosPhoneValidationResult.fromJson(res);
    }
    throw const FormatException('Respons validasi nomor SOS tidak valid.');
  }

  @override
  Future<Map<String, dynamic>> triggerSos({
    double? latitude,
    double? longitude,
    double? accuracyMeters,
    String triggerSource = 'manual_sos',
    String? customMessage,
  }) async {
    final res = await apiClient.post(
      ApiEndpoints.sosTrigger,
      body: {
        'trigger_source': triggerSource,
        'custom_message': ?customMessage,
        if (latitude != null && longitude != null) 'latitude': latitude,
        if (latitude != null && longitude != null) 'longitude': longitude,
        'accuracy_meters': ?accuracyMeters,
      },
      authenticated: true,
    );
    if (res is Map<String, dynamic>) return res;
    throw const FormatException('Respons pengiriman SOS tidak valid.');
  }
}
