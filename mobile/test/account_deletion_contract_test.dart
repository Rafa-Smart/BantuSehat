import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/network/api_client.dart';
import 'package:healty_mobile/core/network/api_endpoints.dart';
import 'package:healty_mobile/data/repositories/account_repository_impl.dart';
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
    'account deletion sends explicit confirmation with the current session',
    () async {
      final previousBaseUrl = ApiEndpoints.baseUrl;
      ApiEndpoints.baseUrl = 'https://api.example.test/api/v1';
      addTearDown(() => ApiEndpoints.baseUrl = previousBaseUrl);
      http.Request? captured;
      final repository = AccountRepositoryImpl(
        ApiClient(
          auth: _AuthStub(),
          client: MockClient((request) async {
            captured = request;
            return http.Response('', 204);
          }),
        ),
      );

      await repository.deleteMyAccount();

      expect(captured?.method, 'DELETE');
      expect(captured?.url.path, '/api/v1/auth/me');
      expect(captured?.headers['authorization'], 'Bearer test-access-token');
      expect(jsonDecode(captured!.body), {'confirmation': 'HAPUS AKUN'});
      expect(captured?.followRedirects, isFalse);
    },
  );
}
