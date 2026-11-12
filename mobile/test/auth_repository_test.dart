import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:healty_mobile/data/auth/supabase_auth_repository.dart';
import 'package:healty_mobile/data/auth/auth_session_store.dart';
import 'package:healty_mobile/core/network/api_client.dart';
import 'package:healty_mobile/data/datasources/medical_remote_datasource.dart';
import 'package:healty_mobile/domain/entities/google_identity_tokens.dart';
import 'package:healty_mobile/domain/repositories/i_google_identity_provider.dart';

Map<String, dynamic> session(String token, {int expires = 3600}) => {
  'access_token': token,
  'refresh_token': 'refresh-$token',
  'expires_in': expires,
};

class _RefreshDeleteFailingStore extends MemoryAuthSessionStore {
  @override
  Future<void> delete(String key) async {
    if (key == 'refresh_token') {
      throw StateError('secure store unavailable');
    }
    await super.delete(key);
  }
}

class _DelayedGoogleIdentityProvider implements IGoogleIdentityProvider {
  final Completer<GoogleIdentityTokens?> result =
      Completer<GoogleIdentityTokens?>();

  @override
  Future<GoogleIdentityTokens?> authenticate() => result.future;

  @override
  Future<void> signOut() async {}
}

void main() {
  test(
    'a delayed Google picker cannot replace a newer password login',
    () async {
      final provider = _DelayedGoogleIdentityProvider();
      final requests = <http.Request>[];
      final auth = SupabaseAuthRepository(
        url: 'https://auth.example',
        publicKey: 'public',
        googleIdentityProvider: provider,
        client: MockClient((request) async {
          requests.add(request);
          return http.Response(jsonEncode(session('password-login')), 200);
        }),
      );

      final googleAttempt = auth.signInWithGoogle();
      await auth.signIn('patient@example.com', 'password');
      provider.result.complete(
        const GoogleIdentityTokens(
          idToken: 'google-id',
          accessToken: 'google-access',
        ),
      );
      await googleAttempt;

      expect(requests, hasLength(1));
      expect(requests.single.url.queryParameters['grant_type'], 'password');
      expect(await auth.getAccessToken(), 'password-login');
    },
  );

  test(
    'session restores after repository recreation and is removed on sign-out',
    () async {
      final store = MemoryAuthSessionStore();
      final first = SupabaseAuthRepository(
        url: 'https://auth.example',
        publicKey: 'public',
        sessionStore: store,
        client: MockClient(
          (_) async => http.Response(jsonEncode(session('saved')), 200),
        ),
      );
      await first.signIn('patient@example.com', 'password');

      final reopened = SupabaseAuthRepository(
        url: 'https://auth.example',
        publicKey: 'public',
        sessionStore: store,
        client: MockClient((_) async => http.Response('{}', 500)),
      );
      expect(await reopened.restoreSession(), isTrue);
      expect(await reopened.getAccessToken(), 'saved');
      await reopened.signOut();
      expect(await first.restoreSession(), isFalse);
      expect(first.isSignedIn, isFalse);
    },
  );

  test('sign-out clears locally and revokes the Supabase session', () async {
    final store = MemoryAuthSessionStore();
    var revoked = false;
    final auth = SupabaseAuthRepository(
      url: 'https://auth.example',
      publicKey: 'public',
      sessionStore: store,
      client: MockClient((request) async {
        if (request.url.path == '/auth/v1/token') {
          return http.Response(jsonEncode(session('logout-token')), 200);
        }
        expect(request.url.path, '/auth/v1/logout');
        expect(request.url.queryParameters['scope'], 'local');
        expect(request.headers['Authorization'], 'Bearer logout-token');
        expect(request.headers['apikey'], 'public');
        revoked = true;
        return http.Response('', 204);
      }),
    );

    await auth.signIn('patient@example.com', 'password');
    await auth.signOut();

    expect(revoked, isTrue);
    expect(auth.isSignedIn, isFalse);
    expect(await store.read('refresh_token'), isNull);
  });

  test(
    'sign-out still revokes remotely if secure-store cleanup fails',
    () async {
      final store = _RefreshDeleteFailingStore();
      var revokeAttempted = false;
      final auth = SupabaseAuthRepository(
        url: 'https://auth.example',
        publicKey: 'public',
        sessionStore: store,
        client: MockClient((request) async {
          if (request.url.path == '/auth/v1/token') {
            return http.Response(jsonEncode(session('cleanup-failure')), 200);
          }
          revokeAttempted = true;
          expect(request.url.queryParameters['scope'], 'local');
          return http.Response('', 204);
        }),
      );

      await auth.signIn('patient@example.com', 'password');
      await auth.signOut();

      expect(revokeAttempted, isTrue);
      expect(auth.isSignedIn, isFalse);
      expect(await store.read('refresh_token'), 'refresh-cleanup-failure');
    },
  );

  test(
    'sign-out reports failure when storage and server revocation fail',
    () async {
      final store = _RefreshDeleteFailingStore();
      var revokeAttempted = false;
      final auth = SupabaseAuthRepository(
        url: 'https://auth.example',
        publicKey: 'public',
        sessionStore: store,
        client: MockClient((request) async {
          if (request.url.path == '/auth/v1/token') {
            return http.Response(
              jsonEncode(session('offline-cleanup-failure')),
              200,
            );
          }
          revokeAttempted = true;
          throw http.ClientException('offline');
        }),
      );

      await auth.signIn('patient@example.com', 'password');
      await expectLater(auth.signOut(), throwsStateError);

      expect(revokeAttempted, isTrue);
      expect(auth.isSignedIn, isFalse);
    },
  );

  test('restored expired access token refreshes before use', () async {
    final store = MemoryAuthSessionStore();
    var refreshes = 0;
    final first = SupabaseAuthRepository(
      url: 'https://auth.example',
      publicKey: 'public',
      sessionStore: store,
      client: MockClient(
        (_) async =>
            http.Response(jsonEncode(session('expired', expires: 1)), 200),
      ),
    );
    await first.signIn('patient@example.com', 'password');

    final reopened = SupabaseAuthRepository(
      url: 'https://auth.example',
      publicKey: 'public',
      sessionStore: store,
      client: MockClient((request) async {
        expect(request.url.queryParameters['grant_type'], 'refresh_token');
        refreshes++;
        return http.Response(jsonEncode(session('rotated')), 200);
      }),
    );

    expect(await reopened.restoreSession(), isTrue);
    expect(await reopened.getAccessToken(), 'rotated');
    expect(refreshes, 1);
  });

  test(
    'transient refresh outage preserves the stored refresh token for retry',
    () async {
      final store = MemoryAuthSessionStore();
      final first = SupabaseAuthRepository(
        url: 'https://auth.example',
        publicKey: 'public',
        sessionStore: store,
        client: MockClient(
          (_) async =>
              http.Response(jsonEncode(session('expired', expires: 1)), 200),
        ),
      );
      await first.signIn('patient@example.com', 'password');

      final offline = SupabaseAuthRepository(
        url: 'https://auth.example',
        publicKey: 'public',
        sessionStore: store,
        client: MockClient((_) async => http.Response('{}', 503)),
      );
      expect(await offline.restoreSession(), isFalse);
      expect(await store.read('refresh_token'), 'refresh-expired');

      final retried = SupabaseAuthRepository(
        url: 'https://auth.example',
        publicKey: 'public',
        sessionStore: store,
        client: MockClient(
          (_) async => http.Response(jsonEncode(session('recovered')), 200),
        ),
      );
      expect(await retried.restoreSession(), isTrue);
      expect(await retried.getAccessToken(), 'recovered');
    },
  );

  test('rejected refresh token is removed from secure storage', () async {
    final store = MemoryAuthSessionStore();
    final first = SupabaseAuthRepository(
      url: 'https://auth.example',
      publicKey: 'public',
      sessionStore: store,
      client: MockClient(
        (_) async =>
            http.Response(jsonEncode(session('expired', expires: 1)), 200),
      ),
    );
    await first.signIn('patient@example.com', 'password');
    final reopened = SupabaseAuthRepository(
      url: 'https://auth.example',
      publicKey: 'public',
      sessionStore: store,
      client: MockClient((_) async => http.Response('{}', 401)),
    );

    expect(await reopened.restoreSession(), isFalse);
    expect(await store.read('refresh_token'), isNull);
  });

  test(
    'login, concurrent refresh, and local sign-out preserve session isolation',
    () async {
      int refreshes = 0;
      final auth = SupabaseAuthRepository(
        url: 'https://auth.example',
        publicKey: 'public',
        client: MockClient((request) async {
          expect(request.headers['apikey'], 'public');
          if (request.url.queryParameters['grant_type'] == 'password') {
            expect(jsonDecode(request.body)['email'], 'patient@example.com');
            return http.Response(jsonEncode(session('first', expires: 1)), 200);
          }
          refreshes++;
          return http.Response(jsonEncode(session('renewed')), 200);
        }),
      );
      await auth.signIn('patient@example.com', 'password');
      expect(auth.isSignedIn, isTrue);
      final tokens = await Future.wait([
        auth.getAccessToken(),
        auth.getAccessToken(),
      ]);
      expect(tokens, ['renewed', 'renewed']);
      expect(refreshes, 1);
      await auth.signOut();
      expect(auth.isSignedIn, isFalse);
      await expectLater(auth.getAccessToken(), throwsStateError);
    },
  );

  test('sign-out cannot be undone by an in-flight refresh', () async {
    final pending = Completer<http.Response>();
    final auth = SupabaseAuthRepository(
      url: 'https://auth.example',
      publicKey: 'public',
      client: MockClient(
        (request) async =>
            request.url.queryParameters['grant_type'] == 'password'
            ? http.Response(jsonEncode(session('first', expires: 1)), 200)
            : pending.future,
      ),
    );
    await auth.signIn('patient@example.com', 'password');
    final refresh = auth.getAccessToken();
    final expectation = expectLater(refresh, throwsStateError);
    await auth.signOut();
    pending.complete(http.Response(jsonEncode(session('late-token')), 200));
    await expectation;
    expect(auth.isSignedIn, isFalse);
  });

  test('failed login does not establish a guest session', () async {
    final auth = SupabaseAuthRepository(
      url: 'https://auth.example',
      publicKey: 'public',
      client: MockClient(
        (_) async => http.Response('invalid credentials', 400),
      ),
    );
    await expectLater(
      auth.signIn('patient@example.com', 'wrong'),
      throwsStateError,
    );
    expect(auth.isSignedIn, isFalse);
  });

  test(
    'DermaScan multipart sends patient reported history with the image',
    () async {
      final auth = SupabaseAuthRepository(
        url: 'https://auth.example',
        publicKey: 'public',
        client: MockClient(
          (_) async => http.Response(jsonEncode(session('skin-token')), 200),
        ),
      );
      await auth.signIn('patient@example.com', 'password');
      var uploadReceived = false;
      final api = ApiClient(
        auth: auth,
        client: MockClient((request) async {
          expect(request.url.path, endsWith('/skin/analyze'));
          expect(request.headers['Authorization'], 'Bearer skin-token');
          expect(request.body, contains('name="evolving_signs"\r\n\r\ntrue'));
          expect(
            request.body,
            contains('name="patient_notes"\r\n\r\nperubahan dua bulan'),
          );
          uploadReceived = true;
          return http.Response('{}', 200);
        }),
      );
      final directory = await Directory.systemTemp.createTemp('healty-derma-');
      final image = File('${directory.path}/lesion.jpg');
      await image.writeAsBytes(List<int>.generate(128, (index) => index));
      try {
        await MedicalRemoteDataSource(apiClient: api).uploadSkinLesion(
          file: image,
          notes: 'perubahan dua bulan',
          evolvingSigns: true,
        );
      } finally {
        await directory.delete(recursive: true);
      }
      expect(uploadReceived, isTrue);
    },
  );

  test(
    'Radar sends the signed-in token with GPS coordinates and geocoding',
    () async {
      final auth = SupabaseAuthRepository(
        url: 'https://auth.example',
        publicKey: 'public',
        client: MockClient(
          (_) async => http.Response(jsonEncode(session('radar-token')), 200),
        ),
      );
      await auth.signIn('patient@example.com', 'password');
      final seen = <http.Request>[];
      final api = ApiClient(
        auth: auth,
        client: MockClient((request) async {
          seen.add(request);
          return http.Response('{}', 200);
        }),
      );
      final remote = MedicalRemoteDataSource(apiClient: api);

      await remote.getNearbyFacilities(latitude: -6.2, longitude: 106.8);
      await remote.geocodeAddress('Jakarta Selatan');

      expect(seen, hasLength(2));
      for (final request in seen) {
        expect(request.headers['Authorization'], 'Bearer radar-token');
      }
      expect(jsonDecode(seen.first.body)['latitude'], -6.2);
      expect(seen.last.url.queryParameters['q'], 'Jakarta Selatan');
    },
  );

  test(
    'registration handles email confirmation and immediate sessions',
    () async {
      final confirmationRequired = SupabaseAuthRepository(
        url: 'https://auth.example',
        publicKey: 'public',
        client: MockClient((request) async {
          expect(request.url.path, '/auth/v1/signup');
          expect(jsonDecode(request.body)['email'], 'new@example.com');
          return http.Response(jsonEncode({'id': 'user-id'}), 200);
        }),
      );
      expect(
        await confirmationRequired.signUp('new@example.com', 'password123'),
        isFalse,
      );
      expect(confirmationRequired.isSignedIn, isFalse);

      final immediate = SupabaseAuthRepository(
        url: 'https://auth.example',
        publicKey: 'public',
        client: MockClient(
          (_) async => http.Response(jsonEncode(session('new')), 200),
        ),
      );
      expect(await immediate.signUp('new@example.com', 'password123'), isTrue);
      expect(immediate.isSignedIn, isTrue);
    },
  );

  test('password recovery does not expose whether an account exists', () async {
    final auth = SupabaseAuthRepository(
      url: 'https://auth.example',
      publicKey: 'public',
      client: MockClient((request) async {
        expect(request.url.path, '/auth/v1/recover');
        expect(
          request.url.queryParameters['redirect_to'],
          'id.healty.mobile://auth/reset-password',
        );
        expect(jsonDecode(request.body)['email'], 'patient@example.com');
        return http.Response('', 200);
      }),
    );
    await auth.recoverPassword('patient@example.com');
    expect(auth.isSignedIn, isFalse);
  });

  test(
    'password recovery accepts callback tokens and updates password securely',
    () async {
      final requests = <http.Request>[];
      final auth = SupabaseAuthRepository(
        url: 'https://auth.example',
        publicKey: 'public',
        client: MockClient((request) async {
          requests.add(request);
          return http.Response('{}', 200);
        }),
      );

      await auth.completePasswordRecovery(
        'id.healty.mobile://auth/reset-password#access_token=recovery-token&type=recovery',
        'new-password-123',
      );

      expect(requests, hasLength(1));
      expect(requests.single.method, 'PUT');
      expect(requests.single.url.path, '/auth/v1/user');
      expect(requests.single.headers['Authorization'], 'Bearer recovery-token');
      expect(jsonDecode(requests.single.body)['password'], 'new-password-123');
      expect(auth.isSignedIn, isFalse);
    },
  );

  test('Flutter normalized iOS route keeps recovery callback data', () async {
    final auth = SupabaseAuthRepository(
      url: 'https://auth.example',
      publicKey: 'public',
      client: MockClient((request) async {
        expect(request.url.path, '/auth/v1/user');
        expect(request.headers['Authorization'], 'Bearer ios-token');
        return http.Response('{}', 200);
      }),
    );
    await auth.completePasswordRecovery(
      '/reset-password?type=recovery#access_token=ios-token',
      'new-password-123',
    );
  });

  test('recovery token hash is verified before password update', () async {
    final requests = <http.Request>[];
    final auth = SupabaseAuthRepository(
      url: 'https://auth.example',
      publicKey: 'public',
      client: MockClient((request) async {
        requests.add(request);
        if (request.url.path == '/auth/v1/verify') {
          expect(jsonDecode(request.body), {
            'token_hash': 'one-time-hash',
            'type': 'recovery',
          });
          return http.Response(
            jsonEncode({'access_token': 'verified-token'}),
            200,
          );
        }
        return http.Response('{}', 200);
      }),
    );
    await auth.completePasswordRecovery(
      'id.healty.mobile://auth/reset-password?type=recovery&token_hash=one-time-hash',
      'new-password-123',
    );
    expect(requests.map((request) => request.url.path), [
      '/auth/v1/verify',
      '/auth/v1/user',
    ]);
    expect(requests.last.headers['Authorization'], 'Bearer verified-token');
  });

  test(
    'recovery rejects wrong route/type before making an auth request',
    () async {
      var calls = 0;
      final auth = SupabaseAuthRepository(
        url: 'https://auth.example',
        publicKey: 'public',
        client: MockClient((_) async {
          calls++;
          return http.Response('{}', 200);
        }),
      );
      await expectLater(
        auth.completePasswordRecovery(
          'https://attacker.example/reset-password#access_token=secret&type=recovery',
          'new-password-123',
        ),
        throwsStateError,
      );
      expect(calls, 0);
    },
  );

  test('clinical and radar requests use Bearer and omit client-supplied patient identity', () async {
    final auth = SupabaseAuthRepository(
      url: 'https://auth.example',
      publicKey: 'public',
      client: MockClient(
        (_) async => http.Response(jsonEncode(session('valid')), 200),
      ),
    );
    await auth.signIn('patient@example.com', 'password');
    final requests = <http.Request>[];
    final api = ApiClient(
      auth: auth,
      client: MockClient((request) async {
        requests.add(request);
        return http.Response('{}', 200);
      }),
    );
    final remote = MedicalRemoteDataSource(apiClient: api);
    await remote.postChatMessage(message: 'batuk');
    await remote.getSoapPreview();
    await remote.exportSoap(recordId: 'own');
    await remote.getNearbyFacilities(latitude: 0, longitude: 0);
    for (final request in requests) {
      expect(request.headers['Authorization'], 'Bearer valid');
      expect(jsonDecode(request.body).containsKey('user_id'), isFalse);
    }
  });
}
