import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/network/api_client.dart';
import 'package:healty_mobile/data/repositories/medical_profile_repository.dart';
import 'package:healty_mobile/data/repositories/soap_sharing_repository.dart';
import 'package:healty_mobile/domain/repositories/i_auth_repository.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

class _ActiveAuth implements IAuthRepository {
  @override
  bool get isSignedIn => true;

  @override
  Future<String> getAccessToken() async => 'active-account-token';

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  test('medical profile and SOAP sharing use the active account session', () async {
    final requests = <http.Request>[];
    final api = ApiClient(
      auth: _ActiveAuth(),
      client: MockClient((request) async {
        requests.add(request);
        if (request.url.path.endsWith('/profile/medical')) {
          return http.Response(jsonEncode({'full_name': 'Pasien Uji'}), 200);
        }
        return http.Response(jsonEncode({'active': true}), 200);
      }),
    );
    addTearDown(api.close);

    final profile = MedicalProfileRepository(api);
    final sharing = SoapSharingRepository(api);
    expect((await profile.getProfile())['full_name'], 'Pasien Uji');
    expect(await sharing.isActive('soap-1'), true);

    expect(requests, hasLength(2));
    for (final request in requests) {
      expect(request.headers['authorization'], 'Bearer active-account-token');
    }
  });
}
