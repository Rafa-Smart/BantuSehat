import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/network/api_client.dart';
import 'package:healty_mobile/data/repositories/patient_consent_repository_impl.dart';
import 'package:healty_mobile/domain/repositories/i_auth_repository.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

class _FakeAuth implements IAuthRepository {
  @override
  bool get isSignedIn => true;
  @override
  Future<String> getAccessToken() async => 'fake-token';
  @override
  Future<void> signIn(String email, String password) async {}
  @override
  Future<void> signInWithGoogle() async {}
  @override
  Future<bool> signUp(String email, String password) async => true;
  @override
  Future<void> recoverPassword(String email) async {}
  @override
  Future<void> completePasswordRecovery(String url, String pwd) async {}
  @override
  Future<bool> restoreSession() async => true;
  @override
  Future<void> signOut() async {}
}

void main() {
  test('falls back to offline notice when remote endpoint throws', () async {
    final client = MockClient((request) async {
      throw http.ClientException('Connection failed');
    });
    final apiClient = ApiClient(auth: _FakeAuth(), client: client);
    final repo = PatientConsentRepositoryImpl(apiClient);

    final status = await repo.getStatus();
    expect(status.accepted, isFalse);
    expect(status.noticeVersion, PatientConsentRepositoryImpl.fallbackNoticeVersion);
    expect(status.noticeSections, isNotEmpty);
  });

  test('accepts offline notice locally when remote endpoint throws', () async {
    final client = MockClient((request) async {
      throw http.ClientException('Connection failed');
    });
    final apiClient = ApiClient(auth: _FakeAuth(), client: client);
    final repo = PatientConsentRepositoryImpl(apiClient);

    final accepted = await repo.accept(PatientConsentRepositoryImpl.fallbackNoticeVersion);
    expect(accepted.accepted, isTrue);
    expect(accepted.noticeVersion, PatientConsentRepositoryImpl.fallbackNoticeVersion);

    // After accepting, getStatus returns accepted=true even while offline
    final status = await repo.getStatus();
    expect(status.accepted, isTrue);
  });

  test('parses remote response when available', () async {
    final client = MockClient((request) async {
      if (request.method == 'GET') {
        return http.Response(
          jsonEncode({
            'accepted': true,
            'notice_version': '2026-11-11-v2',
            'accepted_at': '2026-11-11T10:00:00Z',
            'notice': {
              'version': '2026-11-11-v2',
              'title': 'Remote Title',
              'sections': [
                {'heading': 'H1', 'body': 'B1'},
              ],
            },
          }),
          200,
        );
      }
      return http.Response('Not found', 404);
    });
    final apiClient = ApiClient(auth: _FakeAuth(), client: client);
    final repo = PatientConsentRepositoryImpl(apiClient);

    final status = await repo.getStatus();
    expect(status.accepted, isTrue);
    expect(status.noticeTitle, 'Remote Title');
  });

  test('syncs consent automatically when local consent exists but remote accepted is false', () async {
    var consentPostCalled = false;
    final client = MockClient((request) async {
      if (request.method == 'GET') {
        return http.Response(
          jsonEncode({
            'accepted': false,
            'notice_version': '2026-11-11-v2',
            'accepted_at': null,
            'notice': {
              'version': '2026-11-11-v2',
              'title': 'Remote Title',
              'sections': [
                {'heading': 'H1', 'body': 'B1'},
              ],
            },
          }),
          200,
        );
      }
      if (request.method == 'POST') {
        consentPostCalled = true;
        return http.Response(
          jsonEncode({
            'accepted': true,
            'notice_version': '2026-11-11-v2',
            'accepted_at': '2026-11-11T12:00:00Z',
            'notice': {
              'version': '2026-11-11-v2',
              'title': 'Remote Title',
              'sections': [
                {'heading': 'H1', 'body': 'B1'},
              ],
            },
          }),
          200,
        );
      }
      return http.Response('Not found', 404);
    });
    final apiClient = ApiClient(auth: _FakeAuth(), client: client);
    final repo = PatientConsentRepositoryImpl(apiClient, initialAccepted: true);

    final status = await repo.getStatus();
    expect(status.accepted, isTrue);
    expect(consentPostCalled, isTrue);
  });
}
