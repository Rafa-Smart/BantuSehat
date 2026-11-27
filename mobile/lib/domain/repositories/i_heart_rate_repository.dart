import '../entities/heart_rate_entity.dart';

abstract interface class IHeartRateRepository {
  Future<HeartRateResult> save(HeartRateResult result);
  Future<List<HeartRateResult>> getHistory({int limit = 50, int offset = 0});
  Future<bool> delete(String id);
}
