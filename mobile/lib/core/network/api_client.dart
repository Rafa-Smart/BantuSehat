import '../../domain/repositories/i_auth_repository.dart';

import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import 'url_security_policy.dart';

class ApiClient {
  final http.Client _client;
  final IAuthRepository? auth;
  static const Duration timeoutDuration = Duration(seconds: 25);
  static const Duration aiTimeoutDuration = Duration(seconds: 75);

  ApiClient({http.Client? client, this.auth})
    : _client = client ?? http.Client();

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

  Future<dynamic> get(
    String url, {
    Map<String, String>? queryParams,
    bool authenticated = false,
  }) async {
    Uri uri = Uri.parse(url);
    if (queryParams != null && queryParams.isNotEmpty) {
      uri = uri.replace(queryParameters: queryParams);
    }

    try {
      _requireSecureTransport(uri);
      final response = await _sendJsonRequest(
        'GET',
        uri,
        authenticated: authenticated,
      );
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
    final uri = Uri.parse(url);
    try {
      _requireSecureTransport(uri);
      final response = await _sendJsonRequest(
        'POST',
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

  Future<dynamic> delete(
    String url, {
    Map<String, dynamic>? body,
    Duration timeout = timeoutDuration,
    bool authenticated = true,
  }) async {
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

  Future<dynamic> postMultipart({
    required String url,
    required File file,
    required String fileField,
    Map<String, String>? fields,
    Duration timeout = aiTimeoutDuration,
  }) async {
    final uri = Uri.parse(url);
    try {
      _requireSecureTransport(uri);
      final request = http.MultipartRequest('POST', uri)
        ..followRedirects = false;
      request.headers['Authorization'] = 'Bearer ${await _accessToken()}';
      if (fields != null) {
        request.fields.addAll(fields);
      }

      final multipartFile = await http.MultipartFile.fromPath(
        fileField,
        file.path,
      );
      request.files.add(multipartFile);

      final streamedResponse = await _client.send(request).timeout(timeout);
      final response = await http.Response.fromStream(streamedResponse);
      return _processResponse(response);
    } catch (e) {
      throw _handleException(e);
    }
  }

  Future<http.Response> _sendJsonRequest(
    String method,
    Uri uri, {
    bool authenticated = false,
    Map<String, dynamic>? body,
    Duration timeout = timeoutDuration,
  }) async {
    final request = http.Request(method, uri)..followRedirects = false;
    request.headers.addAll({
      ..._headers,
      if (authenticated) 'Authorization': 'Bearer ${await _accessToken()}',
    });
    if (body != null) request.body = jsonEncode(body);
    final streamed = await _client.send(request).timeout(timeout);
    return http.Response.fromStream(streamed);
  }

  ApiException _handleException(dynamic e) {
    if (e is ApiException) return e;
    if (e is SocketException) {
      return ApiException(
        'Tidak dapat terhubung ke layanan Healty. Periksa koneksi internet lalu coba lagi.',
      );
    }
    if (e is TimeoutException) {
      return ApiException(
        'Layanan Healty belum merespons. Periksa koneksi internet lalu coba lagi.',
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
      String errMsg = switch (response.statusCode) {
        401 => 'Sesi login berakhir. Silakan masuk kembali.',
        403 => 'Anda tidak memiliki akses untuk data ini.',
        404 => 'Layanan yang diminta belum tersedia. Coba lagi nanti.',
        >= 500 => 'Layanan Healty sedang mengalami gangguan. Coba lagi nanti.',
        _ => 'Permintaan belum dapat diproses. Periksa data lalu coba lagi.',
      };
      try {
        final errJson = jsonDecode(utf8.decode(response.bodyBytes));
        if (response.statusCode < 500 &&
            errJson is Map &&
            errJson.containsKey('detail')) {
          errMsg = errJson['detail'].toString();
        }
      } catch (_) {}
      throw ApiException(errMsg, statusCode: response.statusCode);
    }
  }
}

class ApiException implements Exception {
  final String message;
  final int? statusCode;

  ApiException(this.message, {this.statusCode});

  @override
  String toString() => message;
}
