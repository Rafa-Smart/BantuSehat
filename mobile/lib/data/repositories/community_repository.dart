import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../domain/repositories/i_community_repository.dart';

class CommunityRepository implements ICommunityRepository {
  final ApiClient _client;
  final Future<String> Function()? _accessToken;

  CommunityRepository({required this._client, this._accessToken});

  String get _base => '${ApiEndpoints.baseUrl}/community';

  @override
  Future<List<Map<String, dynamic>>> posts({
    bool authenticated = false,
  }) async =>
      _list(await _client.get('$_base/posts', authenticated: authenticated));
  @override
  Future<List<Map<String, dynamic>>> doctors({
    bool authenticated = false,
  }) async =>
      _list(await _client.get('$_base/doctors', authenticated: authenticated));

  @override
  Future<void> followDoctor(String doctorId, {required bool follow}) async {
    if (follow) {
      await _client.put(
        '$_base/members/$doctorId/follow',
        authenticated: true,
        body: {},
      );
    } else {
      await _client.delete(
        '$_base/members/$doctorId/follow',
        authenticated: true,
      );
    }
  }

  @override
  Future<Map<String, dynamic>> me() async =>
      _map(await _client.get('$_base/me', authenticated: true));

  @override
  Future<void> updateProfile(String name, String bio) async {
    await _client.put(
      '$_base/me',
      authenticated: true,
      body: {'display_name': name, 'bio': bio},
    );
  }

  @override
  Future<List<Map<String, dynamic>>> slots(String doctorId) async =>
      _list(await _client.get('$_base/doctors/$doctorId/slots'));
  @override
  Future<List<Map<String, dynamic>>> appointments() async =>
      _list(await _client.get('$_base/appointments', authenticated: true));

  @override
  Future<Map<String, dynamic>> appointmentDetail(String appointmentId) async =>
      _map(
        await _client.get(
          '$_base/appointments/$appointmentId',
          authenticated: true,
        ),
      );

  @override
  Future<Map<String, dynamic>> joinAppointment(String appointmentId) async =>
      _map(
        await _client.post(
          '$_base/appointments/$appointmentId/join',
          authenticated: true,
          body: {},
        ),
      );
  @override
  Future<List<Map<String, dynamic>>> applications() async => _list(
    await _client.get('$_base/admin/applications', authenticated: true),
  );
  @override
  Future<List<Map<String, dynamic>>> reports() async =>
      _list(await _client.get('$_base/admin/reports', authenticated: true));

  @override
  Future<Map<String, dynamic>> publish(
    String caption, {
    bool anonymous = false,
  }) async => _map(
    await _client.post(
      '$_base/posts',
      authenticated: true,
      body: {'caption': caption, 'anonymous': anonymous},
    ),
  );

  @override
  Future<void> uploadPhoto(String postId, File file) async {
    await _upload('$_base/posts/$postId/photo', file);
  }

  @override
  Future<void> editPost(String postId, String caption) async {
    await _client.patch(
      '$_base/posts/$postId',
      authenticated: true,
      body: {'caption': caption},
    );
  }

  @override
  Future<void> deletePost(String postId) async {
    await _client.delete('$_base/posts/$postId', authenticated: true);
  }

  @override
  Future<void> uploadDoctorProof(File file) async {
    await _upload('$_base/doctor/proof', file);
  }

  @override
  Future<Uint8List> doctorProof(String doctorId) async {
    final provider = _accessToken;
    if (provider == null) throw StateError('Masuk sebagai admin.');
    final response = await http.get(
      Uri.parse('$_base/admin/applications/$doctorId/proof'),
      headers: {'Authorization': 'Bearer ${await provider()}'},
    );
    if (response.statusCode != 200) {
      throw StateError('Bukti dokter tidak dapat dibuka.');
    }
    return response.bodyBytes;
  }

  Future<void> _upload(String url, File file) async {
    final provider = _accessToken;
    if (provider == null) throw StateError('Masuk untuk mengunggah foto.');
    if (await file.length() > 5 * 1024 * 1024) {
      throw StateError('Foto maksimal 5 MB.');
    }
    final request = http.MultipartRequest('POST', Uri.parse(url));
    request.headers['Authorization'] = 'Bearer ${await provider()}';
    request.files.add(await http.MultipartFile.fromPath('photo', file.path));
    final response = await http.Response.fromStream(await request.send());
    if (response.statusCode < 200 || response.statusCode >= 300) {
      try {
        final body = jsonDecode(response.body) as Map<String, dynamic>;
        throw StateError(body['detail']?.toString() ?? 'Foto gagal diunggah.');
      } on FormatException {
        throw StateError('Foto gagal diunggah.');
      }
    }
  }

  @override
  Future<void> book(String slotId, {String note = ''}) async {
    await _client.post(
      '$_base/appointments',
      authenticated: true,
      body: {'slot_id': slotId, 'note': note},
    );
  }

  @override
  Future<void> saveAppointmentNote(
    String appointmentId,
    String doctorNote,
  ) async {
    await _client.patch(
      '$_base/appointments/$appointmentId/note',
      authenticated: true,
      body: {'doctor_note': doctorNote},
    );
  }

  @override
  Future<void> applyDoctor(String specialty, String license) async {
    await _client.post(
      '$_base/doctor/apply',
      authenticated: true,
      body: {'specialty': specialty, 'license_reference': license},
    );
  }

  @override
  Future<void> createSlot(DateTime time) async {
    await _client.post(
      '$_base/doctor/slots',
      authenticated: true,
      body: {'starts_at': time.toUtc().toIso8601String()},
    );
  }

  @override
  Future<void> closeSlot(String id) async {
    await _client.delete('$_base/doctor/slots/$id', authenticated: true);
  }

  @override
  Future<void> act(String id, String action) async {
    await _client.post(
      '$_base/appointments/$id/action',
      authenticated: true,
      body: {'action': action},
    );
  }

  @override
  Future<void> reviewDoctor(String id, bool approved, String note) async {
    await _client.post(
      '$_base/admin/applications/$id/review',
      authenticated: true,
      body: {'approved': approved, 'note': note},
    );
  }

  @override
  Future<void> reviewReport(String id, bool hide) async {
    await _client.post(
      '$_base/admin/reports/$id/review',
      authenticated: true,
      body: {'hide': hide},
    );
  }

  @override
  Future<List<Map<String, dynamic>>> comments(String postId) async =>
      _list(await _client.get('$_base/posts/$postId/comments'));

  @override
  Future<void> comment(String postId, String body) async {
    await _client.post(
      '$_base/posts/$postId/comments',
      authenticated: true,
      body: {'body': body},
    );
  }

  @override
  Future<void> like(String postId) async {
    await _client.put(
      '$_base/posts/$postId/like',
      authenticated: true,
      body: {},
    );
  }

  @override
  Future<void> report(String postId, String reason) async {
    await _client.post(
      '$_base/posts/$postId/report',
      authenticated: true,
      body: {'reason': reason},
    );
  }

  static Map<String, dynamic> _map(dynamic value) =>
      Map<String, dynamic>.from(value as Map);
  static List<Map<String, dynamic>> _list(dynamic value) =>
      (value as List).map((item) => _map(item)).toList();
}
