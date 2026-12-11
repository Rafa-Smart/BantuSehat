import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/network/api_client.dart';
import 'package:healty_mobile/data/repositories/screening_repository_impl.dart';
import 'package:healty_mobile/domain/repositories/i_auth_repository.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

class _SignedInPatient implements IAuthRepository {
  @override
  bool get isSignedIn => true;

  @override
  Future<String> getAccessToken() async => 'patient-access-token';

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  test(
    'interview question and evaluation send the patient bearer token',
    () async {
      final requests = <http.Request>[];
      final client = ApiClient(
        auth: _SignedInPatient(),
        client: MockClient((request) async {
          requests.add(request);
          if (request.url.path.endsWith('/next')) {
            return http.Response(
              jsonEncode({
                'next_question': {
                  'id': 'fever',
                  'text_plain': 'Apakah Anda demam?',
                  'type': 'single',
                  'options': [
                    {'value': 'yes', 'label': 'Ya'},
                  ],
                },
              }),
              200,
            );
          }
          return http.Response(
            jsonEncode({
              'module_id': 'anemia',
              'risk_level': 'low',
              'score': 0,
              'title': 'Risiko rendah',
              'history_saved': true,
            }),
            200,
          );
        }),
      );
      addTearDown(client.close);
      final repository = ScreeningRepositoryImpl(apiClient: client);

      final question = await repository.getNextQuestion('anemia', {});
      final evaluation = await repository.evaluateScreening('anemia', {
        'fever': 'yes',
      });

      expect(question?.id, 'fever');
      expect(evaluation.historySaved, true);
      expect(requests, hasLength(2));
      for (final request in requests) {
        expect(request.headers['authorization'], 'Bearer patient-access-token');
        expect(request.method, 'POST');
      }
      expect(requests.first.url.path, endsWith('/screening/anemia/next'));
      expect(requests.last.url.path, endsWith('/screening/anemia/evaluate'));
    },
  );
}
