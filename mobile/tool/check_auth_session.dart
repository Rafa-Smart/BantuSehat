// Run without Flutter engine/socket: dart --packages=.dart_tool/package_config.json tool/check_auth_session.dart
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'package:healty_mobile/data/auth/supabase_auth_repository.dart';
import 'package:healty_mobile/data/auth/auth_session_store.dart';
import 'package:healty_mobile/core/network/api_client.dart';
import 'package:healty_mobile/data/datasources/medical_remote_datasource.dart';

class _UploadCaptureApiClient extends ApiClient {
  final uploads = <Map<String, String>>[];

  @override
  Future<dynamic> postMultipart({
    required String url,
    required File file,
    required String fileField,
    Map<String, String>? fields,
    Duration timeout = ApiClient.aiTimeoutDuration,
  }) async {
    uploads.add(Map<String, String>.from(fields ?? const {}));
    return <String, dynamic>{};
  }
}

class _RefreshDeleteFailingStore extends MemoryAuthSessionStore {
  @override
  Future<void> delete(String key) async {
    if (key == 'refresh_token') throw StateError('secure store unavailable');
    await super.delete(key);
  }
}

void check(bool value, String label) {
  if (!value) throw StateError(label);
}

Map<String, dynamic> session(String token, int expiry) => {
  'access_token': token,
  'refresh_token': 'r-$token',
  'expires_in': expiry,
};
Future<void> main() async {
  const consultationId = '22222222-2222-4222-8222-222222222222';
  final uploadCapture = _UploadCaptureApiClient();
  final scanDataSource = MedicalRemoteDataSource(apiClient: uploadCapture);
  final scanFile = File('/unused/captured-scan');
  await scanDataSource.uploadLabDocument(
    file: scanFile,
    gender: 'female',
    consultationId: consultationId,
  );
  await scanDataSource.uploadSkinLesion(
    file: scanFile,
    consultationId: consultationId,
  );
  await scanDataSource.uploadWoundImage(
    file: scanFile,
    consultationId: consultationId,
  );
  check(
    uploadCapture.uploads.length == 3 &&
        uploadCapture.uploads.every(
          (fields) => fields['consultation_id'] == consultationId,
        ),
    'all medical scans attach the active consultation',
  );

  var refreshes = 0;
  final authStore = MemoryAuthSessionStore();
  final auth = SupabaseAuthRepository(
    url: 'https://auth.test',
    publicKey: 'public',
    sessionStore: authStore,
    client: MockClient((req) async {
      if (req.url.queryParameters['grant_type'] == 'password') {
        return http.Response(jsonEncode(session('first', 1)), 200);
      }
      refreshes++;
      return http.Response(jsonEncode(session('second', 3600)), 200);
    }),
  );
  await auth.signIn('patient@example.com', 'password');
  final tokens = await Future.wait([
    auth.getAccessToken(),
    auth.getAccessToken(),
  ]);
  check(
    tokens.every((t) => t == 'second') && refreshes == 1,
    'concurrent refresh',
  );
  var serverLogoutRequested = false;
  final reopenedAuth = SupabaseAuthRepository(
    url: 'https://auth.test',
    publicKey: 'public',
    sessionStore: authStore,
    client: MockClient((req) async {
      if (req.url.path == '/auth/v1/logout') {
        check(req.url.queryParameters['scope'] == 'local', 'local-only logout');
        check(req.headers['Authorization'] == 'Bearer second', 'logout bearer');
        serverLogoutRequested = true;
        return http.Response('', 204);
      }
      return http.Response('{}', 500);
    }),
  );
  check(await reopenedAuth.restoreSession(), 'session restored after restart');
  check(
    await reopenedAuth.getAccessToken() == 'second',
    'restored access token',
  );
  final retryStore = MemoryAuthSessionStore();
  final expiringAuth = SupabaseAuthRepository(
    url: 'https://auth.test',
    publicKey: 'public',
    sessionStore: retryStore,
    client: MockClient(
      (_) async => http.Response(jsonEncode(session('old', 1)), 200),
    ),
  );
  await expiringAuth.signIn('patient@example.com', 'password');
  final offlineAuth = SupabaseAuthRepository(
    url: 'https://auth.test',
    publicKey: 'public',
    sessionStore: retryStore,
    client: MockClient((_) async => http.Response('{}', 503)),
  );
  check(
    !await offlineAuth.restoreSession(),
    'transient refresh failure is not signed in',
  );
  check(
    await retryStore.read('refresh_token') == 'r-old',
    'transient refresh preserves stored token',
  );
  final retriedAuth = SupabaseAuthRepository(
    url: 'https://auth.test',
    publicKey: 'public',
    sessionStore: retryStore,
    client: MockClient(
      (_) async => http.Response(jsonEncode(session('recovered', 3600)), 200),
    ),
  );
  check(
    await retriedAuth.restoreSession(),
    'session restores after provider recovers',
  );
  check(
    await retriedAuth.getAccessToken() == 'recovered',
    'recovered access token',
  );
  final revokedStore = MemoryAuthSessionStore();
  final revokedSeed = SupabaseAuthRepository(
    url: 'https://auth.test',
    publicKey: 'public',
    sessionStore: revokedStore,
    client: MockClient(
      (_) async => http.Response(jsonEncode(session('revoked', 1)), 200),
    ),
  );
  await revokedSeed.signIn('patient@example.com', 'password');
  final rejectedRefresh = SupabaseAuthRepository(
    url: 'https://auth.test',
    publicKey: 'public',
    sessionStore: revokedStore,
    client: MockClient((_) async => http.Response('{}', 401)),
  );
  check(!await rejectedRefresh.restoreSession(), 'rejected refresh signs out');
  check(
    await revokedStore.read('refresh_token') == null,
    'revoked refresh token cleared',
  );
  var privateCalls = 0, publicCalls = 0, uploadCalls = 0;
  final api = ApiClient(
    auth: reopenedAuth,
    client: MockClient((req) async {
      if (req.url.path == '/private') {
        check(
          req.headers['Authorization'] == 'Bearer second',
          'private header',
        );
        privateCalls++;
      }
      if (req.url.path == '/public') {
        check(!req.headers.containsKey('Authorization'), 'public header');
        publicCalls++;
      }
      if (req.url.path == '/upload') {
        check(req.headers['Authorization'] == 'Bearer second', 'upload header');
        uploadCalls++;
      }
      return http.Response('{}', 200);
    }),
  );
  await api.post('https://backend.test/private', authenticated: true);
  await api.post('https://backend.test/public');
  final directory = await Directory.systemTemp.createTemp('healty-auth-test-');
  final file = File('${directory.path}/upload.txt');
  await file.writeAsString('test');
  try {
    await api.postMultipart(
      url: 'https://backend.test/upload',
      file: file,
      fileField: 'file',
    );
  } finally {
    await directory.delete(recursive: true);
  }
  check(privateCalls == 1 && publicCalls == 1 && uploadCalls == 1, 'transport');
  await reopenedAuth.signOut();
  check(
    !reopenedAuth.isSignedIn && serverLogoutRequested,
    'local and server logout',
  );
  var rejected = false;
  try {
    await reopenedAuth.getAccessToken();
  } on StateError {
    rejected = true;
  }
  check(rejected, 'missing session rejected');

  var recoveryEmailSent = false;
  var recoveryVerified = false;
  var passwordChanged = false;
  final recoveryAuth = SupabaseAuthRepository(
    url: 'https://auth.test',
    publicKey: 'public',
    client: MockClient((req) async {
      if (req.url.path == '/auth/v1/recover') {
        check(
          req.url.queryParameters['redirect_to'] ==
              'id.healty.mobile://auth/reset-password',
          'recovery redirect allowlist URL',
        );
        recoveryEmailSent = true;
        return http.Response('', 200);
      }
      if (req.url.path == '/auth/v1/verify') {
        check(
          jsonDecode(req.body)['type'] == 'recovery',
          'recovery token type',
        );
        recoveryVerified = true;
        return http.Response(
          jsonEncode({'access_token': 'one-time-token'}),
          200,
        );
      }
      if (req.url.path == '/auth/v1/user') {
        check(req.method == 'PUT', 'password update method');
        check(
          req.headers['Authorization'] == 'Bearer one-time-token',
          'recovery-only bearer token',
        );
        check(
          jsonDecode(req.body)['password'] == 'new-password-123',
          'new password body',
        );
        passwordChanged = true;
        return http.Response('{}', 200);
      }
      return http.Response('{}', 404);
    }),
  );
  await recoveryAuth.recoverPassword('patient@example.com');
  await recoveryAuth.completePasswordRecovery(
    'id.healty.mobile://auth/reset-password?type=recovery&token_hash=one-time-hash',
    'new-password-123',
  );
  await recoveryAuth.completePasswordRecovery(
    '/reset-password?type=recovery&token_hash=ios-one-time-hash',
    'new-password-123',
  );
  check(
    recoveryEmailSent && recoveryVerified && passwordChanged,
    'complete password recovery flow',
  );

  final pending = Completer<http.Response>();
  final racing = SupabaseAuthRepository(
    url: 'https://auth.test',
    publicKey: 'public',
    client: MockClient(
      (req) async => req.url.queryParameters['grant_type'] == 'password'
          ? http.Response(jsonEncode(session('first', 1)), 200)
          : pending.future,
    ),
  );
  await racing.signIn('p@example.com', 'password');
  final future = racing.getAccessToken().then(
    (_) => false,
    onError: (_) => true,
  );
  final signOut = racing.signOut();
  pending.complete(http.Response(jsonEncode(session('late', 3600)), 200));
  await signOut;
  check(await future && !racing.isSignedIn, 'logout wins over refresh');

  final partialStore = _RefreshDeleteFailingStore();
  var revokeAfterStorageFailure = false;
  final storageFailureAuth = SupabaseAuthRepository(
    url: 'https://auth.test',
    publicKey: 'public',
    sessionStore: partialStore,
    client: MockClient((req) async {
      if (req.url.path == '/auth/v1/token') {
        return http.Response(jsonEncode(session('storage-failure', 3600)), 200);
      }
      revokeAfterStorageFailure = true;
      return http.Response('', 403);
    }),
  );
  await storageFailureAuth.signIn('p@example.com', 'password');
  await storageFailureAuth.signOut();
  check(
    revokeAfterStorageFailure &&
        !storageFailureAuth.isSignedIn &&
        await partialStore.read('refresh_token') == 'r-storage-failure',
    'server revocation attempted after secure-store failure',
  );

  final failedStore = _RefreshDeleteFailingStore();
  var revokeAttemptedOffline = false;
  final offlineLogoutAuth = SupabaseAuthRepository(
    url: 'https://auth.test',
    publicKey: 'public',
    sessionStore: failedStore,
    client: MockClient((req) async {
      if (req.url.path == '/auth/v1/token') {
        return http.Response(jsonEncode(session('offline-failure', 3600)), 200);
      }
      revokeAttemptedOffline = true;
      throw http.ClientException('offline');
    }),
  );
  await offlineLogoutAuth.signIn('p@example.com', 'password');
  var logoutFailureReported = false;
  try {
    await offlineLogoutAuth.signOut();
  } on StateError {
    logoutFailureReported = true;
  }
  check(
    revokeAttemptedOffline &&
        logoutFailureReported &&
        !offlineLogoutAuth.isSignedIn,
    'logout failure reported when local cleanup and server revoke fail',
  );
  stdout.writeln(
    'PASS: login, concurrent refresh, persisted session restore, Bearer transport, logout, recovery flow, refresh race, logout cleanup failures',
  );
}
