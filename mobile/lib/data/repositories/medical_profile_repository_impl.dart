import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../domain/entities/medical_profile_entity.dart';
import '../../domain/repositories/i_medical_profile_repository.dart';
import '../mappers/medical_profile_mapper.dart';

class MedicalProfileRepositoryImpl implements IMedicalProfileRepository {
  MedicalProfileRepositoryImpl(this._client);

  final ApiClient _client;

  String get _endpoint => '${ApiEndpoints.baseUrl}/profile/medical';

  @override
  Future<MedicalProfileEntity> get() async => mapMedicalProfile(
    await _client.get(
      _endpoint,
      authenticated: true,
      cacheTtl: const Duration(seconds: 30),
    ),
  );

  @override
  Future<MedicalProfileEntity> update(Map<String, dynamic> payload) async =>
      mapMedicalProfile(
        await _client.put(_endpoint, authenticated: true, body: payload),
      );

  @override
  Future<void> skip() async {
    await _client.post('$_endpoint/skip', authenticated: true);
  }

  @override
  Future<List<String>> suggest(
    String kind, {
    String query = '',
    int limit = 12,
  }) async {
    try {
      final uri = Uri.parse(
        '${ApiEndpoints.baseUrl}/profile/suggestions',
      ).replace(queryParameters: {'kind': kind, 'q': query, 'limit': '$limit'});
      final data = await _client.get(uri.toString(), authenticated: true);
      final items = data is Map ? data['items'] : null;
      return items is List
          ? List.unmodifiable(items.whereType<String>())
          : const [];
    } catch (_) {
      return const [];
    }
  }
}
