import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../domain/repositories/i_shared_soap_repository.dart';

class SharedSoapRepositoryImpl implements ISharedSoapRepository {
  SharedSoapRepositoryImpl({required this.client});

  final ApiClient client;

  @override
  Future<Map<String, dynamic>> fetchShared(String token) async {
    final raw = await client.get(ApiEndpoints.soapShareView(token));
    if (raw is! Map<String, dynamic>) {
      throw StateError('Format SOAP bersama tidak valid.');
    }
    return raw;
  }

  @override
  Future<void> saveToHistory(String token) async {
    await client.post(ApiEndpoints.soapShareSave(token), authenticated: true);
  }
}
