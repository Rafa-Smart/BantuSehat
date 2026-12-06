import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../auth/supabase_auth_repository.dart';

class MedicalProfileRepository {
  final ApiClient _client;
  MedicalProfileRepository({ApiClient? client})
      : _client = client ?? ApiClient(auth: SupabaseAuthRepository.instance);

  String get _endpoint => '${ApiEndpoints.baseUrl}/profile/medical';

  Future<Map<String, dynamic>> getProfile() async {
    final data = await _client.get(_endpoint, authenticated: true);
    if (data is! Map<String, dynamic>) {
      throw const FormatException('Profil medis tidak valid.');
    }
    return data;
  }

  Future<Map<String, dynamic>> updateProfile(Map<String, dynamic> payload) async {
    final data = await _client.put(_endpoint, authenticated: true, body: payload);
    if (data is! Map<String, dynamic>) {
      throw const FormatException('Respons pembaruan profil tidak valid.');
    }
    return data;
  }

  Future<void> skipOnboarding() async {
    await _client.post('$_endpoint/skip', authenticated: true);
  }
}
