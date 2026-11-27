import '../entities/health_measurement_entity.dart';

abstract interface class IHealthMeasurementRepository {
  Future<HealthMeasurementEntity> save(HealthMeasurementEntity measurement);
  Future<List<HealthMeasurementEntity>> getHistory({
    required String instrumentId,
    int limit = 50,
    int offset = 0,
  });
  Future<bool> delete(String id);
}
