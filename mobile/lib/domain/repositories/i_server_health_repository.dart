abstract interface class IServerHealthRepository {
  Future<int> checkHealth(String normalizedBaseUrl);
}
