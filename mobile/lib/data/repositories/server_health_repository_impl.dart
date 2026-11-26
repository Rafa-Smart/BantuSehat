import 'package:http/http.dart' as http;

import '../../domain/repositories/i_server_health_repository.dart';

class ServerHealthRepositoryImpl implements IServerHealthRepository {
  final http.Client? _client;

  const ServerHealthRepositoryImpl([this._client]);

  @override
  Future<int> checkHealth(String normalizedBaseUrl) async {
    final client = _client ?? http.Client();
    final ownsClient = _client == null;
    try {
      final uri = Uri.parse('$normalizedBaseUrl/health');
      var res = await client.get(uri).timeout(const Duration(seconds: 5));
      if (res.statusCode != 200) {
        final rootUri = Uri.parse(
          normalizedBaseUrl.replaceAll(RegExp(r'/api/v1/?$'), '/health'),
        );
        res = await client.get(rootUri).timeout(const Duration(seconds: 5));
      }
      return res.statusCode;
    } finally {
      if (ownsClient) {
        client.close();
      }
    }
  }
}
