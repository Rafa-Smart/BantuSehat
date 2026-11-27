import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/repositories/i_health_measurement_repository.dart';

class HealthMeasurementRepositoryImpl implements IHealthMeasurementRepository {
  final ApiClient apiClient;

  HealthMeasurementRepositoryImpl({required this.apiClient});

  @override
  Future<HealthMeasurementEntity> save(
    HealthMeasurementEntity measurement,
  ) async {
    final response = await apiClient.post(
      ApiEndpoints.measurements,
      body: measurement.toCreateJson(),
      authenticated: true,
    );
    if (response is Map<String, dynamic>) {
      return HealthMeasurementEntity.fromJson(response);
    }
    throw const FormatException('Respons penyimpanan pengukuran tidak valid.');
  }

  @override
  Future<List<HealthMeasurementEntity>> getHistory({
    required String instrumentId,
    int limit = 50,
    int offset = 0,
  }) async {
    final response = await apiClient.get(
      ApiEndpoints.measurements,
      queryParams: {
        'instrument_id': instrumentId,
        'limit': '$limit',
        'offset': '$offset',
      },
      authenticated: true,
    );
    if (response is Map<String, dynamic> && response['records'] is List) {
      return (response['records'] as List)
          .whereType<Map<String, dynamic>>()
          .map(HealthMeasurementEntity.fromJson)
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
