import '../../domain/repositories/i_auth_repository.dart';
import '../network/api_client.dart';
import '../network/api_endpoints.dart';

class NativeNotificationPreferenceService {
  final ApiClient _apiClient;

  NativeNotificationPreferenceService({
    IAuthRepository? auth,
    ApiClient? apiClient,
  }) : _apiClient = apiClient ?? ApiClient(auth: auth);

  Future<bool> loadEnabled() async {
    final result = await _apiClient.get(
      ApiEndpoints.notificationStatus,
      authenticated: true,
    );
    return (result['native_enabled'] as bool?) ?? true;
  }

  Future<bool> setEnabled(bool enabled) async {
    final result = await _apiClient.put(
      ApiEndpoints.notificationPreferences,
      authenticated: true,
      body: {'native_enabled': enabled},
    );
    return (result['native_enabled'] as bool?) ?? enabled;
  }
}
