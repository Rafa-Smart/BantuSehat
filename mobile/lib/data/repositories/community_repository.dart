import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../core/services/upload_image_sanitizer.dart';
import '../../domain/entities/community_entities.dart';
import '../../domain/repositories/i_community_repository.dart';
import '../../domain/services/community_query.dart';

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
  Future<void> changeUsername(String username) async {
    await _client.put(
      '$_base/me/username',
      authenticated: true,
      body: {'username': username},
    );
  }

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

  Future<Map<String, dynamic>> _upload(String url, File file) async {
    final provider = _accessToken;
    if (provider == null) throw StateError('Masuk untuk mengunggah foto.');
    if (await file.length() > 5 * 1024 * 1024) {
      throw StateError('Foto maksimal 5 MB.');
    }
    final request = http.MultipartRequest('POST', Uri.parse(url));
    request.headers['Authorization'] = 'Bearer ${await provider()}';
    final upload = await sanitizeImageForUpload(file);
    request.files.add(await http.MultipartFile.fromPath('photo', upload.path));
    final response = await http.Response.fromStream(await request.send());
    if (response.statusCode < 200 || response.statusCode >= 300) {
      try {
        final body = jsonDecode(response.body) as Map<String, dynamic>;
        throw StateError(body['detail']?.toString() ?? 'Foto gagal diunggah.');
      } on FormatException {
        throw StateError('Foto gagal diunggah.');
      }
    }
    if (response.body.isEmpty) return const {};
    return jsonDecode(response.body) as Map<String, dynamic>;
  }

  @override
  Future<String> uploadAvatar(File file) async {
    final data = await _upload('$_base/me/avatar', file);
    return data['avatar_url']?.toString() ?? '';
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
    String doctorNote, {
    bool? shareWithPatient,
  }) async {
    await _client.patch(
      '$_base/appointments/$appointmentId/note',
      authenticated: true,
      body: {
        'doctor_note': doctorNote,
        'share_with_patient': ?shareWithPatient,
      },
    );
  }

  @override
  Future<void> setNoteSaved(String appointmentId, bool saved) async {
    await _client.patch(
      '$_base/appointments/$appointmentId/note-saved',
      authenticated: true,
      body: {'saved': saved},
    );
  }

  @override
  Future<void> applyDoctor(
    String specialty,
    String license, {
    String professionType = 'tenaga_medis',
    String legalName = '',
  }) async {
    await _client.post(
      '$_base/doctor/apply',
      authenticated: true,
      body: {
        'specialty': specialty,
        'license_reference': license,
        'profession_type': professionType,
        'legal_name': legalName,
      },
    );
  }

  @override
  Future<void> createSlots(SlotBatch batch) async {
    await _client.post(
      '$_base/doctor/slots/bulk',
      authenticated: true,
      body: batch.toJson(),
    );
  }

  @override
  Future<void> closeSlot(String id) async {
    await _client.delete('$_base/doctor/slots/$id', authenticated: true);
  }

  @override
  Future<void> updateSlot(String id, SlotUpdate update) async {
    await _client.patch(
      '$_base/doctor/slots/$id',
      authenticated: true,
      body: update.toJson(),
    );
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

  // --- Typed Ponytail V2/V3 Implementations ---

  @override
  Future<CommunityMemberEntity> fetchMeTyped() async =>
      CommunityMemberEntity.fromJson(await me());

  @override
  Future<List<CommunityPostEntity>> fetchPostsTyped({
    String sort = 'new',
    int limit = 20,
    int offset = 0,
    String search = '',
    bool authenticated = true,
  }) async {
    final query = buildCommunityPostsQuery(
      sort: sort,
      limit: limit,
      offset: offset,
      search: search,
    );
    final raw = await _client.get(
      '$_base/posts?$query',
      authenticated: authenticated,
    );
    return _list(raw).map(CommunityPostEntity.fromJson).toList();
  }

  @override
  Future<CommunityPostEntity> fetchPostDetailTyped(String postId) async {
    final raw = await _client.get('$_base/posts/$postId', authenticated: true);
    return CommunityPostEntity.fromJson(_map(raw));
  }

  @override
  Future<List<CommunityPostEntity>> fetchSavedPostsTyped({
    int limit = 20,
  }) async {
    final raw = await _client.get(
      '$_base/me/saved?limit=$limit',
      authenticated: true,
    );
    return _list(raw).map(CommunityPostEntity.fromJson).toList();
  }

  @override
  Future<List<CommunityPostEntity>> fetchLikedPostsTyped({
    int limit = 20,
  }) async {
    final raw = await _client.get(
      '$_base/me/liked?limit=$limit',
      authenticated: true,
    );
    return _list(raw).map(CommunityPostEntity.fromJson).toList();
  }

  @override
  Future<List<CommunityPostEntity>> fetchFollowedPostsTyped({
    int limit = 20,
  }) async {
    final raw = await _client.get(
      '$_base/me/following/posts?limit=$limit',
      authenticated: true,
    );
    return _list(raw).map(CommunityPostEntity.fromJson).toList();
  }

  @override
  Future<CommunityMemberEntity> fetchMemberProfileTyped(String memberId) async {
    final raw = await _client.get(
      '$_base/members/${Uri.encodeComponent(memberId)}',
      authenticated: true,
    );
    return CommunityMemberEntity.fromJson(_map(raw));
  }

  @override
  Future<List<CommunityPostEntity>> fetchMemberPostsTyped(
    String memberId, {
    String? before,
  }) async {
    final q = before != null && before.isNotEmpty
        ? 'limit=20&before=${Uri.encodeComponent(before)}'
        : 'limit=20';
    final raw = await _client.get(
      '$_base/members/${Uri.encodeComponent(memberId)}/posts?$q',
      authenticated: true,
    );
    return _list(raw).map(CommunityPostEntity.fromJson).toList();
  }

  @override
  Future<CommunityPostEntity> publishPostTyped(
    String caption, {
    bool anonymous = false,
  }) async => CommunityPostEntity.fromJson(
    await publish(caption, anonymous: anonymous),
  );

  @override
  Future<void> uploadPostPhotos(String postId, List<File> photos) async {
    if (photos.length > maxCommunityPostPhotos) {
      throw StateError('Maksimal $maxCommunityPostPhotos foto per unggahan.');
    }
    for (final file in photos) {
      await uploadPhoto(postId, file);
    }
  }

  @override
  Future<void> uploadPostVideo(
    String postId,
    File video, {
    String mimeType = 'video/mp4',
  }) async {
    final sizeBytes = await video.length();
    if (sizeBytes > maxCommunityPostVideoBytes) {
      throw StateError('Video maksimal 25 MB.');
    }
    final signed = _map(
      await _client.post(
        '$_base/posts/$postId/media/upload-url',
        authenticated: true,
        body: {'content_type': mimeType, 'size_bytes': sizeBytes},
      ),
    );
    final signedUrl = signed['signed_url']?.toString() ?? '';
    final path = signed['path']?.toString() ?? '';
    if (signedUrl.isEmpty || path.isEmpty) {
      throw StateError('Gagal menyiapkan tautan unggah video.');
    }
    final bytes = await video.readAsBytes();
    final putRes = await http.put(
      Uri.parse(signedUrl),
      headers: {'Content-Type': mimeType, 'x-upsert': 'true'},
      body: bytes,
    );
    if (putRes.statusCode < 200 || putRes.statusCode >= 300) {
      throw StateError('Video gagal diunggah ke penyimpanan.');
    }
    await _client.post(
      '$_base/posts/$postId/media/confirm',
      authenticated: true,
      body: {'path': path, 'content_type': mimeType},
    );
  }

  @override
  Future<void> togglePostLike(String postId, {required bool like}) async {
    if (like) {
      await _client.put(
        '$_base/posts/$postId/like',
        authenticated: true,
        body: {},
      );
    } else {
      await _client.delete('$_base/posts/$postId/like', authenticated: true);
    }
  }

  @override
  Future<void> togglePostSave(String postId, {required bool save}) async {
    if (save) {
      await _client.put(
        '$_base/posts/$postId/save',
        authenticated: true,
        body: {},
      );
    } else {
      await _client.delete('$_base/posts/$postId/save', authenticated: true);
    }
  }

  @override
  Future<List<CommunityCommentEntity>> fetchCommentsTyped(
    String postId, {
    String sort = 'best',
  }) async {
    final raw = await _client.get(
      '$_base/posts/$postId/comments?sort=$sort',
      authenticated: true,
    );
    return _list(raw).map(CommunityCommentEntity.fromJson).toList();
  }

  @override
  Future<CommunityCommentEntity> createCommentTyped(
    String postId,
    String body, {
    String? parentId,
  }) async {
    final payload = <String, dynamic>{'body': body};
    if (parentId != null && parentId.isNotEmpty) {
      payload['parent_id'] = parentId;
    }
    final raw = await _client.post(
      '$_base/posts/$postId/comments',
      authenticated: true,
      body: payload,
    );
    return CommunityCommentEntity.fromJson(_map(raw));
  }

  @override
  Future<CommunityCommentEntity> editCommentTyped(
    String commentId,
    String body,
  ) async {
    final raw = await _client.patch(
      '$_base/comments/$commentId',
      authenticated: true,
      body: {'body': body},
    );
    return CommunityCommentEntity.fromJson(_map(raw));
  }

  @override
  Future<void> deleteCommentTyped(String commentId) async {
    await _client.delete('$_base/comments/$commentId', authenticated: true);
  }

  @override
  Future<void> toggleCommentLike(String commentId, {required bool like}) async {
    if (like) {
      await _client.put(
        '$_base/comments/$commentId/like',
        authenticated: true,
        body: {},
      );
    } else {
      await _client.delete(
        '$_base/comments/$commentId/like',
        authenticated: true,
      );
    }
  }

  @override
  Future<void> reportComment(String commentId, String reason) async {
    await _client.post(
      '$_base/comments/$commentId/report',
      authenticated: true,
      body: {'reason': reason},
    );
  }

  // --- Direct Messages (DM) ---

  @override
  Future<List<DmThreadEntity>> listDmThreads({int offset = 0}) async {
    final raw = await _client.get(
      '$_base/dm/threads?limit=50&offset=$offset',
      authenticated: true,
    );
    return _list(raw).map(DmThreadEntity.fromJson).toList();
  }

  @override
  Future<DmThreadEntity> getDmThread(String threadId) async {
    final raw = await _client.get(
      '$_base/dm/threads/${Uri.encodeComponent(threadId)}',
      authenticated: true,
    );
    return DmThreadEntity.fromJson(_map(raw));
  }

  @override
  Future<DmThreadEntity?> getDmThreadWith(String memberId) async {
    final raw = _map(
      await _client.get(
        '$_base/dm/with/${Uri.encodeComponent(memberId)}',
        authenticated: true,
      ),
    );
    final t = raw['thread'];
    return t is Map
        ? DmThreadEntity.fromJson(Map<String, dynamic>.from(t))
        : null;
  }

  @override
  Future<List<DmMessageEntity>> listDmMessages(
    String threadId, {
    String? before,
  }) async {
    final q = before != null && before.isNotEmpty
        ? 'limit=50&before=${Uri.encodeComponent(before)}'
        : 'limit=50';
    final raw = await _client.get(
      '$_base/dm/threads/${Uri.encodeComponent(threadId)}/messages?$q',
      authenticated: true,
    );
    return _list(raw).map(DmMessageEntity.fromJson).toList();
  }

  @override
  Future<DmWaitResult> waitDmUpdate(
    String threadId, {
    String? after,
    int ownUnread = 0,
  }) async {
    final q = [
      'own_unread=$ownUnread',
      if (after != null) 'after=${Uri.encodeComponent(after)}',
    ].join('&');
    final raw = await _client.get(
      '$_base/dm/threads/${Uri.encodeComponent(threadId)}/wait?$q',
      authenticated: true,
    );
    return DmWaitResult.fromJson(_map(raw));
  }

  @override
  Future<DmThreadEntity> startDm(
    String memberId,
    String body,
    String clientNonce,
  ) async {
    final raw = await _client.post(
      '$_base/dm/start',
      authenticated: true,
      body: {'member_id': memberId, 'body': body, 'client_nonce': clientNonce},
    );
    return DmThreadEntity.fromJson(_map(raw));
  }

  @override
  Future<DmMessageEntity> sendDm(
    String threadId,
    String body,
    String clientNonce,
  ) async {
    final raw = await _client.post(
      '$_base/dm/threads/${Uri.encodeComponent(threadId)}/messages',
      authenticated: true,
      body: {'body': body, 'client_nonce': clientNonce},
    );
    return DmMessageEntity.fromJson(_map(raw));
  }

  @override
  Future<DmThreadEntity> decideDm(
    String threadId, {
    required bool accept,
  }) async {
    final raw = await _client.post(
      '$_base/dm/threads/${Uri.encodeComponent(threadId)}/decision',
      authenticated: true,
      body: {'accept': accept},
    );
    return DmThreadEntity.fromJson(_map(raw));
  }

  @override
  Future<void> markDmRead(String threadId) async {
    await _client.post(
      '$_base/dm/threads/${Uri.encodeComponent(threadId)}/read',
      authenticated: true,
      body: {},
    );
  }

  @override
  Future<void> setDmBlocked(String memberId, {required bool blocked}) async {
    final path = '$_base/dm/blocks/${Uri.encodeComponent(memberId)}';
    if (blocked) {
      await _client.put(path, authenticated: true, body: {});
    } else {
      await _client.delete(path, authenticated: true);
    }
  }

  // --- Consultations, Doctors & Admin Full Parity ---

  @override
  Future<List<CommunityMemberEntity>> fetchDoctorsTyped({
    bool authenticated = true,
  }) async =>
      (await doctors(authenticated: authenticated))
          .map(CommunityMemberEntity.fromJson)
          .toList();

  @override
  Future<List<DoctorSlotEntity>> fetchMySlotsTyped() async =>
      (_list(await _client.get('$_base/doctor/slots', authenticated: true)))
          .map(DoctorSlotEntity.fromJson)
          .toList();

  @override
  Future<List<CommunityMemberEntity>> searchMembersTyped(String query) async =>
      (_list(
        await _client.get(
          '$_base/members/search?q=${Uri.encodeQueryComponent(query.trim())}',
          authenticated: true,
        ),
      )).map(CommunityMemberEntity.fromJson).toList();

  @override
  Future<List<DoctorSlotEntity>> fetchDoctorSlotsTyped(String doctorId) async =>
      (await slots(doctorId)).map(DoctorSlotEntity.fromJson).toList();

  @override
  Future<List<AppointmentEntity>> fetchAppointmentsTyped() async =>
      (await appointments()).map(AppointmentEntity.fromJson).toList();

  @override
  Future<AppointmentEntity> fetchAppointmentDetailTyped(
    String appointmentId,
  ) async => AppointmentEntity.fromJson(await appointmentDetail(appointmentId));

  @override
  Future<List<AdminApplicationEntity>> fetchApplicationsTyped() async =>
      (await applications()).map(AdminApplicationEntity.fromJson).toList();

  @override
  Future<List<AdminReportEntity>> fetchPostReportsTyped() async =>
      (await reports()).map(AdminReportEntity.fromJson).toList();

  @override
  Future<List<AdminCommentReportEntity>> fetchCommentReportsTyped() async {
    final raw = await _client.get(
      '$_base/admin/comment-reports',
      authenticated: true,
    );
    return _list(raw).map(AdminCommentReportEntity.fromJson).toList();
  }

  @override
  Future<void> reviewCommentReport(
    String reportId, {
    required bool hide,
  }) async {
    await _client.post(
      '$_base/admin/comment-reports/$reportId/review',
      authenticated: true,
      body: {'hide': hide},
    );
  }

  @override
  Future<List<CommunityMemberEntity>> fetchAdminDoctorsTyped() async {
    final raw = await _client.get('$_base/admin/doctors', authenticated: true);
    return _list(raw).map(CommunityMemberEntity.fromJson).toList();
  }

  @override
  Future<void> setAdminDoctorStatus(String doctorId, String status) async {
    await _client.post(
      '$_base/admin/doctors/$doctorId/status',
      authenticated: true,
      body: {'status': status},
    );
  }

  @override
  Future<AdminUsageEntity> fetchAdminUsageTyped() async {
    final raw = await _client.get('$_base/admin/usage', authenticated: true);
    return AdminUsageEntity.fromJson(_map(raw));
  }

  @override
  Future<List<AdminAuditLogEntity>> fetchAdminAuditTyped({
    int limit = 25,
  }) async {
    final raw = await _client.get(
      '$_base/admin/audit?limit=$limit',
      authenticated: true,
    );
    return _list(raw).map(AdminAuditLogEntity.fromJson).toList();
  }

  static Map<String, dynamic> _map(dynamic value) =>
      Map<String, dynamic>.from(value as Map);
  static List<Map<String, dynamic>> _list(dynamic value) =>
      (value as List).map((item) => _map(item)).toList();
}
