import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;

class ApiClient {
  final http.Client _client;
  static const Duration timeoutDuration = Duration(seconds: 25);

  ApiClient({http.Client? client}) : _client = client ?? http.Client();

  Map<String, String> get _headers => {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      };

  Future<dynamic> get(String url, {Map<String, String>? queryParams}) async {
    Uri uri = Uri.parse(url);
    if (queryParams != null && queryParams.isNotEmpty) {
      uri = uri.replace(queryParameters: queryParams);
    }

    try {
      final response = await _client.get(uri, headers: _headers).timeout(timeoutDuration);
      return _processResponse(response);
    } catch (e) {
      throw ApiException('Gagal terhubung ke server Healty: ${e.toString()}');
    }
  }

  Future<dynamic> post(String url, {Map<String, dynamic>? body}) async {
    final uri = Uri.parse(url);
    try {
      final response = await _client
          .post(
            uri,
            headers: _headers,
            body: body != null ? jsonEncode(body) : null,
          )
          .timeout(timeoutDuration);
      return _processResponse(response);
    } catch (e) {
      throw ApiException('Gagal mengirim data ke server: ${e.toString()}');
    }
  }

  Future<dynamic> postMultipart({
    required String url,
    required File file,
    required String fileField,
    Map<String, String>? fields,
  }) async {
    final uri = Uri.parse(url);
    try {
      final request = http.MultipartRequest('POST', uri);
      if (fields != null) {
        request.fields.addAll(fields);
      }

      final multipartFile = await http.MultipartFile.fromPath(fileField, file.path);
      request.files.add(multipartFile);

      final streamedResponse = await request.send().timeout(timeoutDuration);
      final response = await http.Response.fromStream(streamedResponse);
      return _processResponse(response);
    } catch (e) {
      throw ApiException('Gagal mengunggah berkas foto/dokumen: ${e.toString()}');
    }
  }

  dynamic _processResponse(http.Response response) {
    if (response.statusCode >= 200 && response.statusCode < 300) {
      if (response.body.isEmpty) return {};
      return jsonDecode(utf8.decode(response.bodyBytes));
    } else {
      String errMsg = 'Terjadi kesalahan server (HTTP ${response.statusCode})';
      try {
        final errJson = jsonDecode(utf8.decode(response.bodyBytes));
        if (errJson is Map && errJson.containsKey('detail')) {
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
