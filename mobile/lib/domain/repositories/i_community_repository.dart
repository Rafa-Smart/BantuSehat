import 'dart:io';
import 'dart:typed_data';

import '../entities/community_entities.dart';

abstract interface class ICommunityRepository {
  // Legacy map-based methods (kept during incremental WP-M2/WP-M3 UI migration)
  Future<List<Map<String, dynamic>>> posts({bool authenticated = false});
  Future<List<Map<String, dynamic>>> doctors({bool authenticated = false});
  Future<void> followDoctor(String doctorId, {required bool follow});
  Future<Map<String, dynamic>> me();
  Future<void> updateProfile(String name, String bio);

  /// Mengganti username unik; server membatasi sekali tiap 30 hari.
  Future<void> changeUsername(String username);
  Future<List<Map<String, dynamic>>> slots(String doctorId);
  Future<List<Map<String, dynamic>>> appointments();
  Future<Map<String, dynamic>> appointmentDetail(String appointmentId);
  Future<Map<String, dynamic>> joinAppointment(String appointmentId);
  Future<List<Map<String, dynamic>>> applications();
  Future<List<Map<String, dynamic>>> reports();
  Future<Map<String, dynamic>> publish(
    String caption, {
    bool anonymous = false,
  });
  Future<void> uploadPhoto(String postId, File file);
  Future<void> editPost(String postId, String caption);
  Future<void> deletePost(String postId);
  Future<void> uploadDoctorProof(File file);

  /// Ganti foto profil sendiri; mengembalikan URL foto baru.
  Future<String> uploadAvatar(File file);
  Future<Uint8List> doctorProof(String doctorId);
  Future<void> book(String slotId, {String note = ''});
  Future<void> saveAppointmentNote(
    String appointmentId,
    String doctorNote, {
    bool? shareWithPatient,
  });
  Future<void> setNoteSaved(String appointmentId, bool saved);
  Future<void> applyDoctor(
    String specialty,
    String license, {
    String professionType,
    String legalName,
  });
  Future<void> createSlots(SlotBatch batch);
  Future<void> closeSlot(String id);
  Future<void> updateSlot(String id, SlotUpdate update);
  Future<void> act(String id, String action);
  Future<void> reviewDoctor(String id, bool approved, String note);
  Future<void> reviewReport(String id, bool hide);
  Future<List<Map<String, dynamic>>> comments(String postId);
  Future<void> comment(String postId, String body);
  Future<void> like(String postId);
  Future<void> report(String postId, String reason);

  // --- Typed Ponytail V2/V3 Community, DM, Doctor & Admin Contracts ---
  Future<CommunityMemberEntity> fetchMeTyped();
  Future<List<CommunityPostEntity>> fetchPostsTyped({
    String sort = 'new',
    int limit = 20,
    int offset = 0,
    String search = '',
    bool authenticated = true,
  });
  Future<CommunityPostEntity> fetchPostDetailTyped(String postId);
  Future<List<CommunityPostEntity>> fetchSavedPostsTyped({int limit = 20});
  Future<List<CommunityPostEntity>> fetchLikedPostsTyped({int limit = 20});
  Future<List<CommunityPostEntity>> fetchFollowedPostsTyped({int limit = 20});
  Future<CommunityMemberEntity> fetchMemberProfileTyped(String memberId);
  Future<List<CommunityPostEntity>> fetchMemberPostsTyped(
    String memberId, {
    String? before,
  });
  Future<CommunityPostEntity> publishPostTyped(
    String caption, {
    bool anonymous = false,
  });
  Future<void> uploadPostPhotos(String postId, List<File> photos);
  Future<void> uploadPostVideo(String postId, File video, {String mimeType});
  Future<void> togglePostLike(String postId, {required bool like});
  Future<void> togglePostSave(String postId, {required bool save});

  Future<List<CommunityCommentEntity>> fetchCommentsTyped(
    String postId, {
    String sort = 'best',
  });
  Future<CommunityCommentEntity> createCommentTyped(
    String postId,
    String body, {
    String? parentId,
  });
  Future<CommunityCommentEntity> editCommentTyped(
    String commentId,
    String body,
  );
  Future<void> deleteCommentTyped(String commentId);
  Future<void> toggleCommentLike(String commentId, {required bool like});
  Future<void> reportComment(String commentId, String reason);

  // Direct Messages (DM)
  Future<List<DmThreadEntity>> listDmThreads({int offset = 0});
  Future<DmThreadEntity> getDmThread(String threadId);
  Future<DmThreadEntity?> getDmThreadWith(String memberId);
  Future<List<DmMessageEntity>> listDmMessages(
    String threadId, {
    String? before,
  });

  /// Long-poll: server menahan hingga ~8 dtk dan membalas segera saat ada pesan baru.
  Future<DmWaitResult> waitDmUpdate(
    String threadId, {
    String? after,
    int ownUnread = 0,
  });
  Future<DmThreadEntity> startDm(
    String memberId,
    String body,
    String clientNonce,
  );
  Future<DmMessageEntity> sendDm(
    String threadId,
    String body,
    String clientNonce,
  );
  Future<DmThreadEntity> decideDm(String threadId, {required bool accept});
  Future<void> markDmRead(String threadId);
  Future<void> setDmBlocked(String memberId, {required bool blocked});

  // Consultations, Doctors & Admin Full Parity
  Future<List<CommunityMemberEntity>> fetchDoctorsTyped({
    bool authenticated = true,
  });
  Future<List<DoctorSlotEntity>> fetchDoctorSlotsTyped(String doctorId);

  /// Seluruh jadwal mendatang milik dokter yang login, termasuk yang sudah dipesan.
  Future<List<DoctorSlotEntity>> fetchMySlotsTyped();

  /// Pasien menemukan dokter; dokter juga menemukan pasien lewat username lengkap.
  Future<List<CommunityMemberEntity>> searchMembersTyped(String query);
  Future<List<AppointmentEntity>> fetchAppointmentsTyped();
  Future<AppointmentEntity> fetchAppointmentDetailTyped(String appointmentId);
  Future<List<AdminApplicationEntity>> fetchApplicationsTyped();
  Future<List<AdminReportEntity>> fetchPostReportsTyped();
  Future<List<AdminCommentReportEntity>> fetchCommentReportsTyped();
  Future<void> reviewCommentReport(String reportId, {required bool hide});
  Future<List<CommunityMemberEntity>> fetchAdminDoctorsTyped();
  Future<void> setAdminDoctorStatus(String doctorId, String status);
  Future<AdminUsageEntity> fetchAdminUsageTyped();
  Future<List<AdminAuditLogEntity>> fetchAdminAuditTyped({int limit = 25});
}
