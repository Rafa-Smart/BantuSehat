import '../../domain/repositories/i_auth_repository.dart';

import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart' show debugPrint;

import 'package:http/http.dart' as http;

import '../services/upload_image_sanitizer.dart';
import 'api_endpoints.dart';
import 'url_security_policy.dart';
import '../feedback/rate_limit_feedback.dart';

class ApiClient {
  final http.Client _client;
  final IAuthRepository? auth;
  static const Duration timeoutDuration = Duration(seconds: 25);
  static const Duration aiTimeoutDuration = Duration(seconds: 75);
  bool _isSyncingConsent = false;

  /// Satu klien HTTP untuk seluruh aplikasi: koneksi keep-alive (TCP + TLS) ke backend
  /// dipakai ulang antar-layar, alih-alih membuka koneksi baru untuk setiap repository.
  static final http.Client _shared = http.Client();
  final bool _ownsClient;

  ApiClient({http.Client? client, this.auth})
    : _client = client ?? _shared,
      _ownsClient = client != null;

  /// Klien bersama tidak ditutup: instance lain masih memakainya.
  void close() {
    if (_ownsClient) _client.close();
  }

  /// Cache baca opt-in (lihat [get] `cacheTtl`): dibagi semua instance, kunci = token + URL,
  /// sehingga ganti akun tidak pernah membaca data akun lain.
  static final Map<String, ({DateTime expiresAt, dynamic body})> _readCache =
      {};
  static final Map<String, Future<dynamic>> _inFlightReads = {};

  /// Dipanggil setiap permintaan tulis dan saat keluar: tidak ada data basi setelah menyimpan.
  static void clearReadCache() {
    _readCache.clear();
    _inFlightReads.clear();
  }

  Future<String> _accessToken() async {
    final repository = auth;
    if (repository == null) {
      throw ApiException('Silakan masuk terlebih dahulu.');
    }
    return repository.getAccessToken();
  }

  Map<String, String> get _headers => {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  };

  bool _isConsentMissingError(http.Response response) {
    if (response.statusCode != 403) return false;
    try {
      final body = utf8.decode(response.bodyBytes).toLowerCase();
      return body.contains('persetujuan privasi');
    } catch (_) {
      return false;
    }
  }

  Future<bool> _attemptConsentAutoSync() async {
    if (_isSyncingConsent) return false;
    _isSyncingConsent = true;
    try {
      final consentUri = Uri.parse(ApiEndpoints.patientConsent);
      final response = await _sendJsonRequest(
        'POST',
        consentUri,
        authenticated: true,
        body: const {
          'notice_version': '2026-11-11-v2',
          'privacy_notice_accepted': true,
          'health_data_processing_accepted': true,
          'ai_processing_acknowledged': true,
        },
      );
      return response.statusCode >= 200 && response.statusCode < 300;
    } catch (_) {
      return false;
    } finally {
      _isSyncingConsent = false;
    }
  }

  /// [cacheTtl]: hanya untuk data yang jarang berubah (profil, katalog skrining). Endpoint yang
  /// di-polling (chat, notifikasi, status konsultasi) tidak boleh memakainya.
  Future<dynamic> get(
    String url, {
    Map<String, String>? queryParams,
    bool authenticated = false,
    Duration? cacheTtl,
  }) async {
    Uri uri = Uri.parse(url);
    if (queryParams != null && queryParams.isNotEmpty) {
      uri = uri.replace(queryParameters: queryParams);
    }
    if (cacheTtl == null) return _get(url, uri, authenticated);

    final identity = authenticated ? await _accessToken() : '';
    final key = '$identity|$uri';
    final cached = _readCache[key];
    if (cached != null && DateTime.now().isBefore(cached.expiresAt)) {
      return cached.body;
    }
    final pending = _inFlightReads[key];
    if (pending != null) return pending;
    final request = _get(url, uri, authenticated).then((body) {
      _readCache[key] = (expiresAt: DateTime.now().add(cacheTtl), body: body);
      return body;
    });
    _inFlightReads[key] = request;
    try {
      return await request;
    } finally {
      if (identical(_inFlightReads[key], request)) _inFlightReads.remove(key);
    }
  }

  Future<dynamic> _get(String url, Uri uri, bool authenticated) async {
    try {
      _requireSecureTransport(uri);
      var response = await _sendJsonRequest(
        'GET',
        uri,
        authenticated: authenticated,
      );
      if (authenticated &&
          !url.contains('/privacy/consent') &&
          _isConsentMissingError(response)) {
        final synced = await _attemptConsentAutoSync();
        if (synced) {
          response = await _sendJsonRequest(
            'GET',
            uri,
            authenticated: authenticated,
          );
        }
      }
      return _processResponse(response);
    } catch (e) {
      throw _handleException(e);
    }
  }

  Future<dynamic> post(
    String url, {
    Map<String, dynamic>? body,
    Duration timeout = timeoutDuration,
    bool authenticated = false,
  }) async {
    clearReadCache();
    final uri = Uri.parse(url);
    try {
      _requireSecureTransport(uri);
      var response = await _sendJsonRequest(
        'POST',
        uri,
        authenticated: authenticated,
        body: body,
        timeout: timeout,
      );
      if (authenticated &&
          !url.contains('/privacy/consent') &&
          _isConsentMissingError(response)) {
        final synced = await _attemptConsentAutoSync();
        if (synced) {
          response = await _sendJsonRequest(
            'POST',
            uri,
            authenticated: authenticated,
            body: body,
            timeout: timeout,
          );
        }
      }
      return _processResponse(response);
    } catch (e) {
      throw _handleException(e);
    }
  }

  /// Sends a POST request expecting an `application/x-ndjson` stream and invokes
  /// [onEvent] for each decoded JSON object line. Returns null if the server
  /// returns 404/405 so callers can fall back to standard POST.
  Future<bool> postNdjsonStream(
    String url, {
    Map<String, dynamic>? body,
    Duration timeout = aiTimeoutDuration,
    bool authenticated = true,
    required void Function(Map<String, dynamic> event) onEvent,
  }) async {
    clearReadCache();
    final uri = Uri.parse(url);
    try {
      _requireSecureTransport(uri);

      Future<http.StreamedResponse> sendRequest() async {
        final request = http.Request('POST', uri)..followRedirects = false;
        request.headers.addAll({
          ..._headers,
          'Accept': 'application/x-ndjson, application/json',
          if (authenticated) 'Authorization': 'Bearer ${await _accessToken()}',
        });
        if (body != null) request.body = jsonEncode(body);
        return _client.send(request).timeout(timeout);
      }

      var streamed = await sendRequest();

      // HF Space cold start: retry on 503
      if (streamed.statusCode == 503 && _isHfSpaceUri(uri)) {
        await streamed.stream.drain<void>();
        for (final delay in _coldStartRetryDelays) {
          await Future.delayed(delay);
          streamed = await sendRequest();
          if (streamed.statusCode != 503) break;
          await streamed.stream.drain<void>();
        }
      }

      if (streamed.statusCode == 404 || streamed.statusCode == 405) {
        await streamed.stream.drain<void>();
        return false;
      }
      if (streamed.statusCode < 200 || streamed.statusCode >= 300) {
        final response = await http.Response.fromStream(streamed);
        _processResponse(response);
      }
      await for (final line
          in streamed.stream
              .transform(utf8.decoder)
              .transform(const LineSplitter())
              .timeout(timeout)) {
        final trimmed = line.trim();
        if (trimmed.isEmpty) continue;
        final decoded = jsonDecode(trimmed);
        if (decoded is Map<String, dynamic>) {
          onEvent(decoded);
        }
      }
      return true;
    } catch (e) {
      throw _handleException(e);
    }
  }

  Future<dynamic> put(
    String url, {
    Map<String, dynamic>? body,
    Duration timeout = timeoutDuration,
    bool authenticated = true,
  }) async {
    clearReadCache();
    final uri = Uri.parse(url);
    try {
      _requireSecureTransport(uri);
      var response = await _sendJsonRequest(
        'PUT',
        uri,
        authenticated: authenticated,
        body: body,
        timeout: timeout,
      );
      if (authenticated &&
          !url.contains('/privacy/consent') &&
          _isConsentMissingError(response)) {
        final synced = await _attemptConsentAutoSync();
        if (synced) {
          response = await _sendJsonRequest(
            'PUT',
            uri,
            authenticated: authenticated,
            body: body,
            timeout: timeout,
          );
        }
      }
      return _processResponse(response);
    } catch (e) {
      throw _handleException(e);
    }
  }

  Future<dynamic> delete(
    String url, {
    Map<String, dynamic>? body,
    Duration timeout = timeoutDuration,
    bool authenticated = true,
  }) async {
    clearReadCache();
    final uri = Uri.parse(url);
    try {
      _requireSecureTransport(uri);
      final response = await _sendJsonRequest(
        'DELETE',
        uri,
        authenticated: authenticated,
        body: body,
        timeout: timeout,
      );
      return _processResponse(response);
    } catch (e) {
      throw _handleException(e);
    }
  }

  Future<dynamic> patch(
    String url, {
    Map<String, dynamic>? body,
    Duration timeout = timeoutDuration,
    bool authenticated = true,
  }) async {
    clearReadCache();
    final uri = Uri.parse(url);
    try {
      _requireSecureTransport(uri);
      final response = await _sendJsonRequest(
        'PATCH',
        uri,
        authenticated: authenticated,
        body: body,
        timeout: timeout,
      );
      return _processResponse(response);
    } catch (e) {
      throw _handleException(e);
    }
  }

  Future<dynamic> postMultipart({
    required String url,
    required File file,
    required String fileField,
    Map<String, String>? fields,
    Duration timeout = aiTimeoutDuration,
  }) async {
    clearReadCache();
    final uri = Uri.parse(url);
    try {
      _requireSecureTransport(uri);
      final upload = await sanitizeImageForUpload(file);

      Future<http.Response> sendMultipart() async {
        final request = http.MultipartRequest('POST', uri)
          ..followRedirects = false;
        request.headers['Authorization'] = 'Bearer ${await _accessToken()}';
        if (fields != null) request.fields.addAll(fields);
        request.files.add(
          await http.MultipartFile.fromPath(fileField, upload.path),
        );
        final streamed = await _client.send(request).timeout(timeout);
        return http.Response.fromStream(streamed);
      }

      var response = await sendMultipart();

      // HF Space cold start retry
      if (response.statusCode == 503 && _isHfSpaceUri(uri)) {
        for (final delay in _coldStartRetryDelays) {
          await Future.delayed(delay);
          response = await sendMultipart();
          if (response.statusCode != 503) break;
        }
      }

      if (!url.contains('/privacy/consent') &&
          _isConsentMissingError(response)) {
        final synced = await _attemptConsentAutoSync();
        if (synced) response = await sendMultipart();
      }
      return _processResponse(response);
    } catch (e) {
      throw _handleException(e);
    }
  }

  static bool _isHfSpaceUri(Uri uri) => uri.host.contains('hf.space');

  static const List<Duration> _coldStartRetryDelays = [
    Duration(seconds: 15),
    Duration(seconds: 20),
    Duration(seconds: 25),
  ];

  Future<http.Response> _sendJsonRequest(
    String method,
    Uri uri, {
    bool authenticated = false,
    Map<String, dynamic>? body,
    Duration timeout = timeoutDuration,
  }) async {
    Future<http.Response> doRequest() async {
      final request = http.Request(method, uri)..followRedirects = false;
      request.headers.addAll({
        ..._headers,
        if (authenticated) 'Authorization': 'Bearer ${await _accessToken()}',
      });
      if (body != null) request.body = jsonEncode(body);
      final streamed = await _client.send(request).timeout(timeout);
      return http.Response.fromStream(streamed);
    }

    final response = await doRequest();
    if (response.statusCode != 503 || !_isHfSpaceUri(uri)) return response;

    // HF Space cold start: auto-retry with backoff
    for (final delay in _coldStartRetryDelays) {
      await Future.delayed(delay);
      final retried = await doRequest();
      if (retried.statusCode != 503) return retried;
    }
    return await doRequest();
  }

  ApiException _handleException(dynamic e) {
    if (e is ApiException) return e;
    // Hanya mode debug: tampilkan sebab asli agar kegagalan tak terjelaskan bisa dilacak.
    assert(() {
      debugPrint('[ApiClient] ${e.runtimeType}: $e');
      return true;
    }());
    if (e is SocketException) {
      return ApiException(
        'Tidak dapat terhubung ke layanan BantuSehat. Periksa koneksi internet lalu coba lagi.',
      );
    }
    if (e is TimeoutException) {
      return ApiException(
        'Server BantuSehat sedang menyala. Tunggu sebentar lalu coba lagi.',
        isWarmingUp: true,
      );
    }
    return ApiException(
      'Permintaan belum dapat diproses. Periksa koneksi lalu coba lagi.',
    );
  }

  void _requireSecureTransport(Uri uri) {
    if (!UrlSecurityPolicy.isAllowedRequestUri(
      uri,
      allowLocalHttp: !const bool.fromEnvironment('dart.vm.product'),
    )) {
      throw ApiException(
        'Konfigurasi layanan tidak aman. Gunakan HTTPS untuk mengirim data.',
      );
    }
  }

  dynamic _processResponse(http.Response response) {
    if (response.statusCode >= 200 && response.statusCode < 300) {
      if (response.body.isEmpty) return {};
      return jsonDecode(utf8.decode(response.bodyBytes));
    } else {
      if (response.statusCode == 429) {
        rateLimitFeedback.report(
          retryAfter: parseRetryAfter(response.headers['retry-after']),
        );
      }
      throw ApiException(
        _errorMessage(response),
        statusCode: response.statusCode,
      );
    }
  }

  String _errorMessage(http.Response response) {
    if (response.statusCode == 429) {
      return rateLimitMessage(parseRetryAfter(response.headers['retry-after']));
    }
    var message = switch (response.statusCode) {
      401 => 'Sesi login berakhir. Silakan masuk kembali.',
      403 => 'Anda tidak memiliki akses untuk data ini.',
      404 => 'Layanan yang diminta belum tersedia. Coba lagi nanti.',
      503 =>
        'Server BantuSehat sedang menyala. Tunggu sebentar lalu coba lagi.',
      >= 500 =>
        'Layanan BantuSehat sedang mengalami gangguan. Coba lagi nanti.',
      _ => 'Permintaan belum dapat diproses. Periksa data lalu coba lagi.',
    };
    try {
      final errJson = jsonDecode(utf8.decode(response.bodyBytes));
      if (response.statusCode < 500 &&
          errJson is Map &&
          errJson.containsKey('detail')) {
        message = errJson['detail'].toString();
      }
    } catch (_) {}
    return message;
  }
}

class ApiException implements Exception {
  final String message;
  final int? statusCode;
  final bool isWarmingUp;

  ApiException(this.message, {this.statusCode, this.isWarmingUp = false});

  @override
  String toString() => message;
}
