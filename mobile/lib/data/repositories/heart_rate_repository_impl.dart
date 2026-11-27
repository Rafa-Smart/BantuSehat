import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../domain/entities/heart_rate_entity.dart';
import '../../domain/repositories/i_heart_rate_repository.dart';

class HeartRateRepositoryImpl implements IHeartRateRepository {
  final ApiClient apiClient;

  HeartRateRepositoryImpl({required this.apiClient});

  @override
  Future<HeartRateResult> save(HeartRateResult result) async {
    final payload = result.toMeasurementJson();
    final response = await apiClient.post(
      ApiEndpoints.measurements,
      body: payload,
      authenticated: true,
    );
    if (response is Map<String, dynamic>) {
      return HeartRateResult.fromMeasurementJson(response);
    }
    throw const FormatException(
      'Respons penyimpanan detak jantung tidak valid.',
    );
  }

  @override
  Future<List<HeartRateResult>> getHistory({
    int limit = 50,
    int offset = 0,
  }) async {
    final response = await apiClient.get(
      ApiEndpoints.measurements,
      queryParams: {
        'instrument_id': 'heart_rate_ppg',
        'limit': '$limit',
        'offset': '$offset',
      },
      authenticated: true,
    );
    if (response is Map<String, dynamic> && response['records'] is List) {
      return (response['records'] as List)
          .whereType<Map<String, dynamic>>()
          .map(HeartRateResult.fromMeasurementJson)
          .toList(growable: false);
    }
    return const [];
  }

  @override
  Future<bool> delete(String id) async {
    final response = await apiClient.delete(
      ApiEndpoints.measurementDetail(id),
      authenticated: true,
    );
    return response is Map<String, dynamic> && response['deleted'] == true;
  }
}
