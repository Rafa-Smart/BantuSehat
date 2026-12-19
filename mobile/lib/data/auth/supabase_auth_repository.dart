import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../domain/repositories/i_google_identity_provider.dart';
import '../../core/feedback/rate_limit_feedback.dart';
import '../../core/network/url_security_policy.dart';

import '../../domain/entities/multi_account_session.dart';
import '../../domain/entities/password_policy.dart';
import '../../domain/repositories/i_auth_repository.dart';
import 'auth_session_store.dart';
import 'auth_session_store_stub.dart'
    if (dart.library.ui) 'auth_session_store_native.dart'
    as platform_session;

const passwordRecoveryRedirect = 'id.healty.mobile://auth/reset-password';

class InvalidRefreshSession extends StateError {
  InvalidRefreshSession()
    : super('Sesi login tidak valid atau telah berakhir.');
}

/// Access/refresh tokens persist only in the platform secure session store.
/// Passwords are never stored or logged.
class SupabaseAuthRepository implements IAuthRepository, ISessionVaultAuth {
  static final instance = createDefault();
  final http.Client _client;
  final String _url;
  final String _publicKey;
  final AuthSessionStore _sessionStore;
  final IGoogleIdentityProvider? googleIdentityProvider;
  String? _accessToken;
  String? _refreshToken;
  DateTime? _expiresAt;
  Future<String>? _refreshing;
  int _generation = 0;

  static const String defaultSupabaseUrl =
      'https://ygmrbyoebraipdptwloi.supabase.co';
  static const String defaultSupabaseAnonKey =
      'sb_publishable_qbXeAeAUbxwguXPVL8xJ6g_HqibAAPo';

  void close() => _client.close();

  SupabaseAuthRepository({
    http.Client? client,
    String? url,
    String? publicKey,
    AuthSessionStore? sessionStore,
    this.googleIdentityProvider,
  }) : _client = client ?? http.Client(),
       _sessionStore = sessionStore ?? MemoryAuthSessionStore(),
       _url =
           UrlSecurityPolicy.normalizeBaseUrl(
             url ??
                 const String.fromEnvironment(
                   'SUPABASE_URL',
                   defaultValue: defaultSupabaseUrl,
                 ),
             allowLocalHttp: !const bool.fromEnvironment('dart.vm.product'),
           ) ??
           defaultSupabaseUrl,
       _publicKey =
           publicKey ??
           const String.fromEnvironment(
             'SUPABASE_PUBLISHABLE_KEY',
             defaultValue: String.fromEnvironment(
               'SUPABASE_ANON_KEY',
               defaultValue: defaultSupabaseAnonKey,
             ),
           );

  static SupabaseAuthRepository createDefault({
    IGoogleIdentityProvider? googleIdentityProvider,
  }) => SupabaseAuthRepository(
    sessionStore: platform_session.createPlatformAuthSessionStore(),
    googleIdentityProvider: googleIdentityProvider,
  );

  @override
  bool get isSignedIn => _accessToken != null;

  @override
  Future<void> signIn(String email, String password) async {
    final generation = ++_generation;
    final data = await _tokenRequest('password', {
      'email': email.trim(),
      'password': password,
    });
    await _acceptSession(data, generation);
  }

  @override
  Future<void> signInWithGoogle() async {
    if (_url.isEmpty || _publicKey.isEmpty) {
      throw StateError(
        'Konfigurasi login belum tersedia. Hubungi pengelola aplikasi.',
      );
    }
    final provider = googleIdentityProvider;
    if (provider == null) {
      throw StateError(
        'Login Google belum dikonfigurasi. Pengelola aplikasi perlu menambahkan OAuth Client ID Android/iOS dan Web.',
      );
    }
    final generation = ++_generation;
    final identity = await provider.authenticate();
    if (identity == null) return; // User cancelled the provider sheet.
    // A slower Google account picker must not replace a newer login attempt.
    if (generation != _generation) return;
    final data = await _tokenRequest('id_token', {
      'provider': 'google',
      'id_token': identity.idToken,
      'access_token': identity.accessToken,
    });
    await _acceptSession(data, generation);
  }

  @override
  Future<bool> signUp(String email, String password) async {
    if (_url.isEmpty || _publicKey.isEmpty) {
      throw StateError(
        'Konfigurasi login belum tersedia. Hubungi pengelola aplikasi.',
      );
    }
    final response = await _client
        .post(
          Uri.parse('$_url/auth/v1/signup'),
          headers: {'apikey': _publicKey, 'Content-Type': 'application/json'},
          body: jsonEncode({'email': email.trim(), 'password': password}),
        )
        .timeout(const Duration(seconds: 15));
    _reportRateLimit(response);
    if (response.statusCode != 200 && response.statusCode != 201) {
      var errorMessage = 'Akun belum dapat dibuat. Periksa data dan coba lagi.';
      try {
        final err = jsonDecode(response.body);
        if (err is Map<String, dynamic>) {
          final errorCode = (err['error_code'] ?? err['code'])?.toString();
          final msg = (err['msg'] ?? err['message'] ?? '').toString();
          if (errorCode == 'user_already_exists' ||
              msg.toLowerCase().contains('already registered') ||
              msg.toLowerCase().contains('already exists')) {
            errorMessage = 'Email ini sudah terdaftar. Silakan pilih tab "Masuk" dengan kata sandi Anda.';
          } else if (errorCode == 'weak_password' ||
              msg.toLowerCase().contains('at least')) {
            errorMessage =
                'Kata sandi terlalu pendek. Gunakan minimal $passwordMinLength karakter.';
          } else if (errorCode == 'over_email_send_rate_limit' ||
              response.statusCode == 429) {
            errorMessage = 'Terlalu banyak permintaan pendaftaran. Silakan tunggu 60 detik sebelum mencoba lagi.';
          } else if (msg.isNotEmpty) {
            errorMessage = msg;
          }
        }
      } catch (_) {}
      throw StateError(errorMessage);
    }
    final decoded = jsonDecode(response.body);
    if (decoded is! Map<String, dynamic>) {
      throw StateError('Respons pendaftaran tidak valid.');
    }
    if (decoded['access_token'] is String &&
        decoded['refresh_token'] is String &&
        decoded['expires_in'] is num) {
      final generation = ++_generation;
      await _acceptSession(decoded, generation);
      return true;
    }
    return false;
  }

  @override
  Future<void> recoverPassword(String email) async {
    if (_url.isEmpty || _publicKey.isEmpty) {
      throw StateError(
        'Konfigurasi login belum tersedia. Hubungi pengelola aplikasi.',
      );
    }
    final uri = Uri.parse('$_url/auth/v1/recover')
        .replace(queryParameters: {'redirect_to': passwordRecoveryRedirect});
    final response = await _client
        .post(
          uri,
          headers: {'apikey': _publicKey, 'Content-Type': 'application/json'},
          body: jsonEncode({'email': email.trim()}),
        )
        .timeout(const Duration(seconds: 15));
    _reportRateLimit(response);
    if (response.statusCode != 200 && response.statusCode != 204) {
      throw StateError(
        'Permintaan pemulihan belum dapat diproses. Coba lagi nanti.',
      );
    }
  }

  @override
  Future<void> completePasswordRecovery(
    String callbackUrl,
    String newPassword,
  ) async {
    if (_url.isEmpty || _publicKey.isEmpty) {
      throw StateError('Konfigurasi login belum tersedia.');
    }
    if (newPassword.length < 6) {
      throw StateError('Kata sandi baru harus minimal 6 karakter.');
    }

    final uri = Uri.tryParse(callbackUrl);
    if (uri == null || !_isRecoveryRoute(uri)) {
      throw StateError('Tautan pemulihan tidak valid.');
    }
    final params = <String, String>{...uri.queryParameters};
    if (uri.fragment.isNotEmpty) {
      try {
        params.addAll(Uri.splitQueryString(uri.fragment));
      } on FormatException {
        throw StateError('Tautan pemulihan tidak valid.');
      }
    }
    if (params['type'] != 'recovery') {
      throw StateError('Tautan ini bukan tautan pemulihan kata sandi.');
    }

    String? accessToken = params['access_token'];
    final tokenHash = params['token_hash'];
    if ((accessToken == null || accessToken.isEmpty) &&
        tokenHash != null &&
        tokenHash.isNotEmpty) {
      final verified = await _client
          .post(
            Uri.parse('$_url/auth/v1/verify'),
            headers: {'apikey': _publicKey, 'Content-Type': 'application/json'},
            body: jsonEncode({'token_hash': tokenHash, 'type': 'recovery'}),
          )
          .timeout(const Duration(seconds: 15));
    _reportRateLimit(verified);
      if (verified.statusCode != 200) {
        throw StateError('Tautan pemulihan kedaluwarsa atau sudah digunakan.');
      }
      final body = jsonDecode(verified.body);
      if (body is Map<String, dynamic> && body['access_token'] is String) {
        accessToken = body['access_token'] as String;
      }
    }
    if (accessToken == null || accessToken.isEmpty) {
      throw StateError('Tautan pemulihan tidak memiliki sesi yang valid.');
    }

    final response = await _client
        .put(
          Uri.parse('$_url/auth/v1/user'),
          headers: {
            'apikey': _publicKey,
            'Authorization': 'Bearer $accessToken',
            'Content-Type': 'application/json',
          },
          body: jsonEncode({'password': newPassword}),
        )
        .timeout(const Duration(seconds: 15));
    _reportRateLimit(response);
    if (response.statusCode != 200) {
      throw StateError('Tautan pemulihan tidak valid atau sudah kedaluwarsa.');
    }
    await signOut();
  }

  bool _isRecoveryRoute(Uri uri) {
    final customScheme =
        uri.scheme == 'id.healty.mobile' &&
        uri.host == 'auth' &&
        uri.path == '/reset-password';
    final flutterRoute =
        uri.scheme.isEmpty &&
        (uri.path == '/auth/reset-password' || uri.path == '/reset-password');
    return customScheme || flutterRoute;
  }

  @override
  Future<String> getAccessToken() async {
    if (_accessToken == null) {
      throw StateError('Silakan masuk terlebih dahulu.');
    }
    if (_expiresAt!.isAfter(DateTime.now().add(const Duration(seconds: 60)))) {
      return _accessToken!;
    }
    final pending = _refreshing;
    if (pending != null) return pending;
    final task = _refresh(_generation);
    _refreshing = task;
    try {
      return await task;
    } finally {
      if (identical(_refreshing, task)) _refreshing = null;
    }
  }

  Future<String> _refresh(int generation) async {
    try {
      final data = await _tokenRequest('refresh_token', {
        'refresh_token': _refreshToken,
      });
      await _acceptSession(data, generation);
      return _accessToken!;
    } on InvalidRefreshSession {
      await signOut();
      rethrow;
    }
  }

  @override
  Future<bool> restoreSession() async {
    final generation = _generation;
    String? access;
    String? refresh;
    String? expiresAtRaw;
    try {
      access = await _sessionStore.read('access_token');
      refresh = await _sessionStore.read('refresh_token');
      expiresAtRaw = await _sessionStore.read('expires_at_ms');
    } catch (_) {
      _clearMemorySession();
      return false;
    }
    if (_generation != generation) return isSignedIn;
    final expiresAtMs = int.tryParse(expiresAtRaw ?? '');
    if (access == null ||
        access.isEmpty ||
        refresh == null ||
        refresh.isEmpty ||
        expiresAtMs == null ||
        expiresAtMs <= 0) {
      await signOut();
      return false;
    }
    _accessToken = access;
    _refreshToken = refresh;
    _expiresAt = DateTime.fromMillisecondsSinceEpoch(expiresAtMs);
    if (_expiresAt!.isAfter(DateTime.now().add(const Duration(seconds: 60)))) {
      return true;
    }
    try {
      await getAccessToken();
      return true;
    } on InvalidRefreshSession {
      return false;
    } catch (_) {
      // A transient network/provider failure must not erase a still-usable
      // refresh token. The next launch can retry restoration.
      _clearMemorySession();
      return false;
    }
  }

  /// Batas permintaan dari Supabase Auth ditampilkan lewat umpan balik global.
  void _reportRateLimit(http.Response response) {
    if (response.statusCode != 429) return;
    rateLimitFeedback.report(
      retryAfter: parseRetryAfter(response.headers['retry-after']),
    );
  }

  Future<Map<String, dynamic>> _tokenRequest(
    String grant,
    Map<String, dynamic> body,
  ) async {
    if (_url.isEmpty || _publicKey.isEmpty) {
      throw StateError(
        'Konfigurasi login belum tersedia. Hubungi pengelola aplikasi.',
      );
    }
    final response = await _client
        .post(
          Uri.parse('$_url/auth/v1/token?grant_type=$grant'),
          headers: {'apikey': _publicKey, 'Content-Type': 'application/json'},
          body: jsonEncode(body),
        )
        .timeout(const Duration(seconds: 15));
    _reportRateLimit(response);
    if (response.statusCode == 400 || response.statusCode == 401) {
      if (grant == 'refresh_token') throw InvalidRefreshSession();
      var errorMessage =
          'Email, kata sandi, atau sesi tidak valid. Silakan masuk kembali.';
      try {
        final err = jsonDecode(response.body);
        if (err is Map<String, dynamic>) {
          final desc =
              (err['error_description'] ?? err['msg'] ?? err['message'] ?? '')
                  .toString();
          if (desc.toLowerCase().contains('invalid login credentials')) {
            errorMessage =
                'Email atau kata sandi salah. Silakan periksa kembali.';
          } else if (desc.toLowerCase().contains('email not confirmed')) {
            errorMessage = 'Email belum dikonfirmasi. Periksa kotak masuk atau spam email Anda.';
          } else if (desc.isNotEmpty) {
            errorMessage = desc;
          }
        }
      } catch (_) {}
      throw StateError(errorMessage);
    }
    if (response.statusCode != 200) {
      throw StateError(
        'Layanan login sedang tidak tersedia. Coba kembali nanti.',
      );
    }
    final data = jsonDecode(response.body);
    if (data is! Map<String, dynamic>) {
      throw StateError('Respons login tidak valid.');
    }
    return data;
  }

  Future<void> _acceptSession(Map<String, dynamic> data, int generation) async {
    if (generation != _generation) throw StateError('Sesi telah berakhir.');
    final access = data['access_token'];
    final refresh = data['refresh_token'];
    final expiry = data['expires_in'];
    if (access is! String ||
        access.isEmpty ||
        refresh is! String ||
        refresh.isEmpty ||
        expiry is! num ||
        expiry <= 0) {
      throw StateError('Respons sesi tidak lengkap.');
    }
    _accessToken = access;
    _refreshToken = refresh;
    _expiresAt = DateTime.now().add(Duration(seconds: expiry.toInt()));
    try {
      await _sessionStore.write('access_token', access);
      await _sessionStore.write('refresh_token', refresh);
      await _sessionStore.write(
        'expires_at_ms',
        _expiresAt!.millisecondsSinceEpoch.toString(),
      );
    } catch (_) {
      _accessToken = null;
      _refreshToken = null;
      _expiresAt = null;
      try {
        await _clearStoredSession();
      } catch (_) {}
      throw StateError('Sesi belum dapat disimpan dengan aman di perangkat.');
    }
    if (generation != _generation) {
      await _clearStoredSession();
      throw StateError('Sesi telah berakhir.');
    }
  }

  @override
  Future<void> signOut() async {
    final token = _accessToken;
    _generation++;
    _clearMemorySession();
    var localSessionCleared = false;
    try {
      await _clearStoredSession();
      localSessionCleared = true;
    } catch (_) {
      // Still revoke this device's refresh session remotely when possible.
    }

    try {
      await googleIdentityProvider?.signOut().timeout(
        const Duration(seconds: 3),
      );
    } catch (_) {
      // Clear the local Supabase session even if Google is unavailable.
    }

    // Clear this device first so a slow or unavailable auth service cannot
    // keep the patient signed in locally. Supabase revokes the server session
    // when reachable; local sign-out still succeeds if that request fails.
    var serverSessionRevoked = false;
    if (token != null && _url.isNotEmpty && _publicKey.isNotEmpty) {
      try {
        final response = await _client
            .post(
              Uri.parse('$_url/auth/v1/logout')
                  .replace(queryParameters: const {'scope': 'local'}),
              headers: {'apikey': _publicKey, 'Authorization': 'Bearer $token'},
            )
            .timeout(const Duration(seconds: 5));
        serverSessionRevoked =
            (response.statusCode >= 200 && response.statusCode < 300) ||
            const {401, 403, 404}.contains(response.statusCode);
      } catch (_) {
        // The local store was attempted above; report only if it also failed.
      }
    }
    if (!localSessionCleared && !serverSessionRevoked) {
      throw StateError(
        'Logout belum dapat dipastikan. Periksa koneksi dan coba keluar lagi.',
      );
    }
  }

  @override
  StoredAccountSession? get currentAccountSession {
    final access = _accessToken;
    final refresh = _refreshToken;
    if (access == null ||
        access.isEmpty ||
        refresh == null ||
        refresh.isEmpty) {
      return null;
    }
    try {
      final parts = access.split('.');
      if (parts.length < 2) return null;
      final normalized = base64Url.normalize(parts[1]);
      final decoded = jsonDecode(utf8.decode(base64Url.decode(normalized)));
      if (decoded is! Map<String, dynamic>) return null;
      final userId = decoded['sub'] as String? ?? '';
      if (userId.isEmpty) return null;
      final email = decoded['email'] as String? ?? '';
      final userMeta = decoded['user_metadata'];
      final appMeta = decoded['app_metadata'];
      var displayName = '';
      String? avatarUrl;
      if (userMeta is Map) {
        final rawName = userMeta['full_name'] ?? userMeta['name'];
        if (rawName is String) displayName = rawName.trim();
        final rawAvatar = userMeta['avatar_url'] ?? userMeta['picture'];
        if (rawAvatar is String && rawAvatar.trim().isNotEmpty) {
          avatarUrl = rawAvatar.trim();
        }
      }
      if (displayName.isEmpty) {
        displayName = email.contains('@')
            ? email.split('@').first
            : 'Pasien BantuSehat';
      }
      var provider = 'email';
      if (appMeta is Map && appMeta['provider'] is String) {
        provider = (appMeta['provider'] as String).trim().toLowerCase();
      }
      return StoredAccountSession(
        userId: userId,
        email: email,
        displayName: displayName,
        avatarUrl: avatarUrl,
        provider: provider.isEmpty ? 'email' : provider,
        refreshToken: refresh,
        lastActiveAt: DateTime.now(),
      );
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> activateStoredSession({required String refreshToken}) async {
    final trimmed = refreshToken.trim();
    if (trimmed.isEmpty) {
      throw InvalidRefreshSession();
    }
    final generation = ++_generation;
    final data = await _tokenRequest('refresh_token', {
      'refresh_token': trimmed,
    });
    await _acceptSession(data, generation);
  }

  void _clearMemorySession() {
    _accessToken = null;
    _refreshToken = null;
    _expiresAt = null;
    _refreshing = null;
  }

  Future<void> _clearStoredSession() async {
    await Future.wait([
      _sessionStore.delete('access_token'),
      _sessionStore.delete('refresh_token'),
      _sessionStore.delete('expires_at_ms'),
    ]);
  }
}
