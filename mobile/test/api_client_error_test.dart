import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/network/api_client.dart';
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
  test('server errors do not expose internal response details', () async {
    final client = ApiClient(
      client: MockClient(
        (_) async =>
            http.Response('{"detail":"database password leaked"}', 500),
      ),
    );

    try {
      await client.get('https://api.example.test/health');
      fail('Expected server error');
    } on ApiException catch (error) {
      expect(error.message, contains('sedang mengalami gangguan'));
      expect(error.message, isNot(contains('password')));
    }
  });

  test('network errors do not expose backend URL or raw exception', () async {
    final client = ApiClient(
      client: MockClient(
        (_) async => throw const SocketException('secret detail'),
      ),
    );

    try {
      await client.get('https://private-host.example.test/secret-path');
      fail('Expected network error');
    } on ApiException catch (error) {
      expect(error.message, contains('Periksa koneksi internet'));
      expect(error.message, isNot(contains('private-host')));
      expect(error.message, isNot(contains('secret detail')));
    }
  });

  test('unencrypted non-local requests are rejected before sending', () async {
    var sent = false;
    final client = ApiClient(
      client: MockClient((_) async {
        sent = true;
        return http.Response('{}', 200);
      }),
    );

    try {
      await client.get('http://api.example.test/api/v1/triage');
      fail('Expected insecure transport to be rejected');
    } on ApiException catch (error) {
      expect(error.message, contains('HTTPS'));
    }
    expect(sent, isFalse);
  });

  test(
    'API requests do not follow redirects that could expose bearer tokens',
    () async {
      final redirectPolicies = <bool>[];
      final client = ApiClient(
        auth: _AuthStub(),
        client: MockClient((request) async {
          redirectPolicies.add(request.followRedirects);
          return http.Response('', 307);
        }),
      );

      for (final request in <Future<dynamic>>[
        client.get(
          'https://api.example.test/api/v1/profile',
          authenticated: true,
        ),
        client.post(
          'https://api.example.test/api/v1/profile',
          body: const <String, dynamic>{},
          authenticated: true,
        ),
      ]) {
        try {
          await request;
        } on ApiException {
          // A redirect is surfaced as an unsuccessful API response.
        }
      }

      expect(redirectPolicies, [false, false]);
    },
  );
}
