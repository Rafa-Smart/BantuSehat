import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/network/api_client.dart';
import 'package:healty_mobile/data/datasources/medical_remote_datasource.dart';
import 'package:healty_mobile/domain/repositories/i_auth_repository.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

class _AuthStub implements IAuthRepository {
  @override
  bool get isSignedIn => true;

  @override
  Future<String> getAccessToken() async => 'test-access-token';

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  test(
    'medicine search sends bearer authentication to the private endpoint',
    () async {
      http.Request? capturedRequest;
      final api = ApiClient(
        auth: _AuthStub(),
        client: MockClient((request) async {
          capturedRequest = request;
          return http.Response(
            jsonEncode({
              'query': 'paracetamol',
              'total_found': 0,
              'items': <dynamic>[],
            }),
            200,
          );
        }),
      );

      await MedicalRemoteDataSource(apiClient: api)
          .searchMedicines(query: 'paracetamol', limit: 20, drugClass: 'Bebas');

      expect(
        capturedRequest?.headers['authorization'],
        'Bearer test-access-token',
      );
      expect(capturedRequest?.url.queryParameters, {
        'q': 'paracetamol',
        'limit': '20',
        'drug_class': 'Bebas',
      });
    },
  );
}
