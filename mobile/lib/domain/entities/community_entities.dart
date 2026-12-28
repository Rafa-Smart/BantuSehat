// Pure Dart domain entities for Community, DM, Doctor Portal, Consultations & Admin.
// Single Source of Truth aligned 1:1 with backend FastAPI schemas and Web TS types.

const int maxCommunityPostPhotos = 5;
const int maxCommunityPostVideoBytes = 25 * 1024 * 1024;

String _str(dynamic v, [String fallback = '']) =>
    v is String ? v : (v?.toString() ?? fallback);

int _int(dynamic v, [int fallback = 0]) =>
    v is int ? v : (int.tryParse(v?.toString() ?? '') ?? fallback);

bool _bool(dynamic v, [bool fallback = false]) => v is bool ? v : fallback;

Map<String, dynamic> _asMap(dynamic v) =>
    v is Map ? Map<String, dynamic>.from(v) : const <String, dynamic>{};

class CommunityMemberEntity {
  final String userId;
  final String username;
  final String displayName;
  final String bio;
  final String role; // 'patient' | 'doctor_applicant' | 'doctor' | 'admin'
  final String? doctorStatus;
  final String? specialty;

  /// Hanya terisi untuk pemilik akun dan admin: jenis profesi dan nama lengkap sesuai STR/SIP.
  final String professionType;
  final String legalName;
  final String? verificationNote;
  final bool hasProof;
  final bool viewerIsFollowing;
  final bool viewerIsSelf;

  /// Profil: penonton boleh DM (dokter hanya lewat janji konsultasi).
  final bool chatAllowed;

  /// Direktori dokter: mulai slot terbuka terdekat, null bila belum ada jadwal.
  final String? nextSlotAt;
  final String? updatedAt;

  /// URL foto profil publik; null berarti pakai inisial nama.
  final String? avatarUrl;

  /// Hanya pada profil lengkap (/me, /members/{id}): jumlah pengikut dan yang diikuti.
  final int followersCount;
  final int followingCount;

  const CommunityMemberEntity({
    required this.userId,
    this.username = '',
    required this.displayName,
    this.bio = '',
    this.role = 'patient',
    this.doctorStatus,
    this.specialty,
    this.professionType = 'tenaga_medis',
    this.legalName = '',
    this.verificationNote,
    this.hasProof = false,
    this.viewerIsFollowing = false,
    this.viewerIsSelf = false,
    this.chatAllowed = false,
    this.nextSlotAt,
    this.updatedAt,
    this.avatarUrl,
    this.followersCount = 0,
    this.followingCount = 0,
  });

  bool get isDoctor => role == 'doctor';
  bool get isDoctorApplicant => role == 'doctor_applicant';
  bool get isAdmin => role == 'admin';

  factory CommunityMemberEntity.fromJson(Map<String, dynamic> json) =>
      CommunityMemberEntity(
        userId: _str(json['user_id']),
        username: _str(json['username']),
        displayName: _str(json['display_name'], 'Anggota'),
        bio: _str(json['bio']),
        role: _str(json['role'], 'patient'),
        doctorStatus: json['doctor_status']?.toString(),
        specialty: json['specialty']?.toString(),
        professionType: _str(json['profession_type'], 'tenaga_medis'),
        legalName: _str(json['legal_name']),
        verificationNote: json['verification_note']?.toString(),
        hasProof: _bool(json['has_proof']),
        viewerIsFollowing: _bool(json['viewer_is_following']),
        viewerIsSelf: _bool(json['viewer_is_self']),
        chatAllowed: _bool(json['chat_allowed']),
        nextSlotAt: json['next_slot_at']?.toString(),
        updatedAt: json['updated_at']?.toString(),
        avatarUrl: json['avatar_url']?.toString(),
        followersCount: _int(json['followers_count']),
        followingCount: _int(json['following_count']),
      );

  CommunityMemberEntity copyWith({String? avatarUrl}) => CommunityMemberEntity(
    userId: userId,
    username: username,
    displayName: displayName,
    bio: bio,
    role: role,
    doctorStatus: doctorStatus,
    specialty: specialty,
    professionType: professionType,
    legalName: legalName,
    verificationNote: verificationNote,
    hasProof: hasProof,
    viewerIsFollowing: viewerIsFollowing,
    viewerIsSelf: viewerIsSelf,
    chatAllowed: chatAllowed,
    nextSlotAt: nextSlotAt,
    updatedAt: updatedAt,
    avatarUrl: avatarUrl ?? this.avatarUrl,
    followersCount: followersCount,
    followingCount: followingCount,
  );
}

class CommunityMediaItemEntity {
  final String url;
  final String type; // 'image' | 'video'
  final String? mime;

  const CommunityMediaItemEntity({
    required this.url,
    required this.type,
    this.mime,
  });

  bool get isVideo => type == 'video';

  factory CommunityMediaItemEntity.fromJson(Map<String, dynamic> json) =>
      CommunityMediaItemEntity(
        url: _str(json['url']),
        type: _str(json['type'], 'image'),
        mime: json['mime']?.toString(),
      );
}

class CommunityPostEntity {
  final String id;
  final String caption;
  final bool anonymous;
  final String? imageUrl;
  final List<CommunityMediaItemEntity> mediaItems;
  final String createdAt;
  final int likesCount;
  final int commentsCount;
  final bool viewerIsAuthor;
  final bool viewerLiked;
  final bool viewerSaved;
  final String authorUserId;
  final String authorName;
  final String authorRole;
  final String? authorSpecialty;
  final String? authorAvatarUrl;

  const CommunityPostEntity({
    required this.id,
    required this.caption,
    required this.anonymous,
    this.imageUrl,
    this.mediaItems = const [],
    required this.createdAt,
    this.likesCount = 0,
    this.commentsCount = 0,
    this.viewerIsAuthor = false,
    this.viewerLiked = false,
    this.viewerSaved = false,
    this.authorUserId = '',
    this.authorName = 'Anonim',
    this.authorRole = 'patient',
    this.authorSpecialty,
    this.authorAvatarUrl,
  });

  List<CommunityMediaItemEntity> get effectiveMedia {
    if (mediaItems.isNotEmpty) return mediaItems;
    if (imageUrl != null && imageUrl!.isNotEmpty) {
      return [CommunityMediaItemEntity(url: imageUrl!, type: 'image')];
    }
    return const [];
  }

  CommunityPostEntity copyWith({
    String? caption,
    int? likesCount,
    int? commentsCount,
    bool? viewerLiked,
    bool? viewerSaved,
  }) => CommunityPostEntity(
    id: id,
    caption: caption ?? this.caption,
    anonymous: anonymous,
    imageUrl: imageUrl,
    mediaItems: mediaItems,
    createdAt: createdAt,
    likesCount: likesCount ?? this.likesCount,
    commentsCount: commentsCount ?? this.commentsCount,
    viewerIsAuthor: viewerIsAuthor,
    viewerLiked: viewerLiked ?? this.viewerLiked,
    viewerSaved: viewerSaved ?? this.viewerSaved,
    authorUserId: authorUserId,
    authorName: authorName,
    authorRole: authorRole,
    authorSpecialty: authorSpecialty,
    authorAvatarUrl: authorAvatarUrl,
  );

  factory CommunityPostEntity.fromJson(Map<String, dynamic> json) {
    final author = _asMap(json['author']);
    final rawMedia = json['media_items'];
    final media = rawMedia is List
        ? rawMedia
              .map((e) => CommunityMediaItemEntity.fromJson(_asMap(e)))
              .where((m) => m.url.isNotEmpty)
              .toList(growable: false)
        : const <CommunityMediaItemEntity>[];
    return CommunityPostEntity(
      id: _str(json['id']),
      caption: _str(json['caption']),
      anonymous: _bool(json['anonymous']),
      imageUrl: json['image_url']?.toString(),
      mediaItems: media,
      createdAt: _str(json['created_at']),
      likesCount: _int(json['likes_count']),
      commentsCount: _int(json['comments_count']),
      viewerIsAuthor: _bool(json['viewer_is_author']),
      viewerLiked: _bool(json['viewer_liked']),
      viewerSaved: _bool(json['viewer_saved']),
      authorUserId: _str(author['user_id']),
      authorName: _str(author['display_name'], 'Anggota'),
      authorRole: _str(author['role'], 'patient'),
      authorSpecialty: author['specialty']?.toString(),
      authorAvatarUrl: author['avatar_url']?.toString(),
    );
  }
}

class CommunityCommentEntity {
  final String id;
  final String? postId;
  final String? parentId;
  final int depth;
  final String body;
  final String createdAt;
  final String? editedAt;
  final String? deletedAt;
  final int likesCount;
  final bool viewerLiked;
  final bool viewerIsAuthor;
  final String authorUserId;
  final String authorName;
  final String authorRole;

  const CommunityCommentEntity({
    required this.id,
    this.postId,
    this.parentId,
    this.depth = 0,
    required this.body,
    required this.createdAt,
    this.editedAt,
    this.deletedAt,
    this.likesCount = 0,
    this.viewerLiked = false,
    this.viewerIsAuthor = false,
    this.authorUserId = '',
    this.authorName = 'Anggota',
    this.authorRole = 'patient',
  });

  bool get isDeleted => deletedAt != null && deletedAt!.isNotEmpty;

  factory CommunityCommentEntity.fromJson(Map<String, dynamic> json) {
    final author = _asMap(json['author']);
    return CommunityCommentEntity(
      id: _str(json['id']),
      postId: json['post_id']?.toString(),
      parentId: json['parent_id']?.toString(),
      depth: _int(json['depth']),
      body: _str(json['body']),
      createdAt: _str(json['created_at']),
      editedAt: json['edited_at']?.toString(),
      deletedAt: json['deleted_at']?.toString(),
      likesCount: _int(json['likes_count']),
      viewerLiked: _bool(json['viewer_liked']),
      viewerIsAuthor: _bool(json['viewer_is_author']),
      authorUserId: _str(author['user_id']),
      authorName: _str(author['display_name'], 'Anggota'),
      authorRole: _str(author['role'], 'patient'),
    );
  }
}

class CommentTreeNode {
  final CommunityCommentEntity comment;
  final List<CommentTreeNode> replies;

  CommentTreeNode({required this.comment, List<CommentTreeNode>? replies})
    : replies = replies ?? <CommentTreeNode>[];
}

/// Pure Ponytail tree builder: turns flat API comment list into nested tree.
List<CommentTreeNode> buildCommentTree(List<CommunityCommentEntity> flat) {
  final byId = <String, CommentTreeNode>{};
  final roots = <CommentTreeNode>[];
  for (final item in flat) {
    byId[item.id] = CommentTreeNode(comment: item);
  }
  for (final item in flat) {
    final node = byId[item.id]!;
    final parent = item.parentId != null ? byId[item.parentId!] : null;
    if (parent != null) {
      parent.replies.add(node);
    } else {
      roots.add(node);
    }
  }
  return roots;
}

class DmThreadEntity {
  final String id;
  final CommunityMemberEntity peer;
  final String status; // 'pending' | 'active' | 'declined'
  final bool requestedByMe;
  final String? lastMessageAt;
  final String lastMessagePreview;
  final String? lastMessageSenderId;
  final int unreadCount;
  final bool blockedByMe;
  final bool blockedByPeer;

  const DmThreadEntity({
    required this.id,
    required this.peer,
    required this.status,
    required this.requestedByMe,
    this.lastMessageAt,
    this.lastMessagePreview = '',
    this.lastMessageSenderId,
    this.unreadCount = 0,
    this.blockedByMe = false,
    this.blockedByPeer = false,
  });

  factory DmThreadEntity.fromJson(Map<String, dynamic> json) => DmThreadEntity(
    id: _str(json['id']),
    peer: CommunityMemberEntity.fromJson(_asMap(json['peer'])),
    status: _str(json['status'], 'pending'),
    requestedByMe: _bool(json['requested_by_me']),
    lastMessageAt: json['last_message_at']?.toString(),
    lastMessagePreview: _str(json['last_message_preview']),
    lastMessageSenderId: json['last_message_sender_id']?.toString(),
    unreadCount: _int(json['unread_count']),
    blockedByMe: _bool(json['blocked_by_me']),
    blockedByPeer: _bool(json['blocked_by_peer']),
  );
}

/// Hasil long-poll chat: `messages` terisi bila `changed` (pesan baru atau status baca berubah).
class DmWaitResult {
  final bool changed;
  final List<DmMessageEntity> messages;
  final DmThreadEntity thread;

  const DmWaitResult({
    required this.changed,
    required this.messages,
    required this.thread,
  });

  factory DmWaitResult.fromJson(Map<String, dynamic> json) => DmWaitResult(
    changed: json['changed'] == true,
    messages: [
      for (final m in (json['messages'] as List? ?? const []))
        if (m is Map) DmMessageEntity.fromJson(_asMap(m)),
    ],
    thread: DmThreadEntity.fromJson(_asMap(json['thread'])),
  );
}

class DmMessageEntity {
  final String id;
  final String threadId;
  final String senderId;
  final String body;
  final String createdAt;
  final String? readAt;

  const DmMessageEntity({
    required this.id,
    required this.threadId,
    required this.senderId,
    required this.body,
    required this.createdAt,
    this.readAt,
  });

  factory DmMessageEntity.fromJson(Map<String, dynamic> json) =>
      DmMessageEntity(
        id: _str(json['id']),
        threadId: _str(json['thread_id']),
        senderId: _str(json['sender_id']),
        body: _str(json['body']),
        createdAt: _str(json['created_at']),
        readAt: json['read_at']?.toString(),
      );
}

class DoctorSlotEntity {
  static const kindVideo = 'video';
  static const kindInPerson = 'in_person';

  final String id;
  final String startsAt;
  final String endsAt;
  final String kind; // 'video' | 'in_person'
  final String location;

  /// Hanya terisi pada jadwal milik dokter sendiri.
  final String? appointmentId;
  final String? bookingStatus; // 'requested' | 'confirmed' | null

  const DoctorSlotEntity({
    required this.id,
    required this.startsAt,
    required this.endsAt,
    this.kind = kindVideo,
    this.location = '',
    this.appointmentId,
    this.bookingStatus,
  });

  bool get isInPerson => kind == kindInPerson;

  factory DoctorSlotEntity.fromJson(Map<String, dynamic> json) =>
      DoctorSlotEntity(
        id: _str(json['id']),
        startsAt: _str(json['starts_at']),
        endsAt: _str(json['ends_at']),
        kind: _str(json['kind'], kindVideo),
        location: _str(json['location']),
        appointmentId: json['appointment_id']?.toString(),
        bookingStatus: json['booking_status']?.toString(),
      );
}

/// Perubahan satu jadwal terbuka (PATCH /doctor/slots/{id}).
class SlotUpdate {
  final DateTime startsAt;
  final int durationMinutes;
  final String kind;
  final String location;

  const SlotUpdate({
    required this.startsAt,
    required this.durationMinutes,
    required this.kind,
    this.location = '',
  });

  Map<String, dynamic> toJson() => {
    'starts_at': startsAt.toUtc().toIso8601String(),
    'duration_minutes': durationMinutes,
    'kind': kind,
    'location': kind == DoctorSlotEntity.kindInPerson ? location.trim() : '',
  };
}

/// Permintaan membuat banyak jadwal sekaligus (satu jenis, durasi, dan lokasi).
class SlotBatch {
  final List<DateTime> starts;
  final int durationMinutes;
  final String kind;
  final String location;

  const SlotBatch({
    required this.starts,
    required this.durationMinutes,
    required this.kind,
    this.location = '',
  });

  Map<String, dynamic> toJson() => {
    'starts_at': [for (final s in starts) s.toUtc().toIso8601String()],
    'duration_minutes': durationMinutes,
    'kind': kind,
    'location': location.trim(),
  };
}

class AppointmentEntity {
  final String id;
  final String status; // 'requested' | 'confirmed' | 'declined' | 'cancelled' | 'completed' | 'no_show'
  final String note;
  final String doctorNote;

  /// Dokter memilih membagikan catatan; bila false pasien tidak menerima isinya.
  final bool doctorNoteShared;

  /// Waktu pasien menyimpan hasil konsultasi; null bila belum disimpan.
  final String? patientNoteSavedAt;
  final String doctorId;
  final String patientId;
  final String? patientName;
  final String? doctorName;
  final String? doctorSpecialty;
  final String? dailyRoomName;
  final DoctorSlotEntity? slot;

  const AppointmentEntity({
    required this.id,
    required this.status,
    this.note = '',
    this.doctorNote = '',
    this.doctorNoteShared = false,
    this.patientNoteSavedAt,
    required this.doctorId,
    required this.patientId,
    this.patientName,
    this.doctorName,
    this.doctorSpecialty,
    this.dailyRoomName,
    this.slot,
  });

  factory AppointmentEntity.fromJson(Map<String, dynamic> json) {
    final slotMap = json['doctor_slots'];
    return AppointmentEntity(
      id: _str(json['id']),
      status: _str(json['status'], 'requested'),
      note: _str(json['note']),
      doctorNote: _str(json['doctor_note']),
      doctorNoteShared: json['doctor_note_shared'] == true,
      patientNoteSavedAt: json['patient_note_saved_at']?.toString(),
      doctorId: _str(json['doctor_id']),
      patientId: _str(json['patient_id']),
      patientName: json['patient_name']?.toString(),
      doctorName: json['doctor_name']?.toString(),
      doctorSpecialty: json['doctor_specialty']?.toString(),
      dailyRoomName: json['daily_room_name']?.toString(),
      slot: slotMap is Map ? DoctorSlotEntity.fromJson(_asMap(slotMap)) : null,
    );
  }

  bool get noteSavedByPatient =>
      patientNoteSavedAt != null && doctorNote.isNotEmpty;
}

class AdminApplicationEntity {
  final CommunityMemberEntity member;
  final String licenseReference;
  final String verificationNote;
  final bool hasProof;
  final String? updatedAt;

  const AdminApplicationEntity({
    required this.member,
    required this.licenseReference,
    this.verificationNote = '',
    this.hasProof = false,
    this.updatedAt,
  });

  factory AdminApplicationEntity.fromJson(Map<String, dynamic> json) =>
      AdminApplicationEntity(
        member: CommunityMemberEntity.fromJson(json),
        licenseReference: _str(json['license_reference']),
        verificationNote: _str(json['verification_note']),
        hasProof: _bool(json['has_proof']),
        updatedAt: json['updated_at']?.toString(),
      );
}

class AdminReportEntity {
  final String id;
  final String postId;
  final String reason;
  final String? postCaption;
  final String? postImageUrl;
  final bool postAnonymous;
  final String? authorId;
  final String? authorName;
  final String? authorUsername;
  final String? reporterId;
  final String? reporterName;
  final String? reporterUsername;
  final String createdAt;

  const AdminReportEntity({
    required this.id,
    required this.postId,
    required this.reason,
    this.postCaption,
    this.postImageUrl,
    this.postAnonymous = false,
    this.authorId,
    this.authorName,
    this.authorUsername,
    this.reporterId,
    this.reporterName,
    this.reporterUsername,
    required this.createdAt,
  });

  factory AdminReportEntity.fromJson(Map<String, dynamic> json) =>
      AdminReportEntity(
        id: _str(json['id']),
        postId: _str(json['post_id']),
        reason: _str(json['reason']),
        postCaption: json['post_caption']?.toString(),
        postImageUrl: json['post_image_url']?.toString(),
        postAnonymous: json['post_anonymous'] == true,
        authorId: json['author_id']?.toString(),
        authorName: json['author_name']?.toString(),
        authorUsername: json['author_username']?.toString(),
        reporterId: json['reporter_id']?.toString(),
        reporterName: json['reporter_name']?.toString(),
        reporterUsername: json['reporter_username']?.toString(),
        createdAt: _str(json['created_at']),
      );
}

class AdminCommentReportEntity {
  final String id;
  final String commentId;
  final String? postId;
  final String reason;
  final String? commentBody;
  final String createdAt;

  const AdminCommentReportEntity({
    required this.id,
    required this.commentId,
    this.postId,
    required this.reason,
    this.commentBody,
    required this.createdAt,
  });

  factory AdminCommentReportEntity.fromJson(Map<String, dynamic> json) =>
      AdminCommentReportEntity(
        id: _str(json['id']),
        commentId: _str(json['comment_id']),
        postId: json['post_id']?.toString(),
        reason: _str(json['reason']),
        commentBody: json['comment_body']?.toString(),
        createdAt: _str(json['created_at']),
      );
}

class AdminUsageEntity {
  final String month;
  final int reservedSessions;
  final int estimatedParticipantMinutes;
  final int bookingLimit;
  final int remainingBookingSlots;

  const AdminUsageEntity({
    required this.month,
    required this.reservedSessions,
    required this.estimatedParticipantMinutes,
    required this.bookingLimit,
    required this.remainingBookingSlots,
  });

  factory AdminUsageEntity.fromJson(Map<String, dynamic> json) =>
      AdminUsageEntity(
        month: _str(json['month'], '-'),
        reservedSessions: _int(json['reserved_sessions']),
        estimatedParticipantMinutes: _int(
          json['estimated_reserved_participant_minutes'],
        ),
        bookingLimit: _int(json['booking_limit']),
        remainingBookingSlots: _int(json['remaining_booking_slots']),
      );
}

class AdminAuditLogEntity {
  final int id;
  final String actorId;
  final String actorName;
  final String action;
  final String targetId;
  final String detail;
  final String createdAt;

  const AdminAuditLogEntity({
    required this.id,
    required this.actorId,
    this.actorName = '',
    required this.action,
    required this.targetId,
    required this.detail,
    required this.createdAt,
  });

  factory AdminAuditLogEntity.fromJson(Map<String, dynamic> json) =>
      AdminAuditLogEntity(
        id: _int(json['id']),
        actorId: _str(json['actor_id']),
        actorName: _str(json['actor_name'], 'Admin'),
        action: _str(json['action']),
        targetId: _str(json['target_id']),
        detail: _str(json['detail']),
        createdAt: _str(json['created_at']),
      );
}

/// Pure Dart helper: format appointment status in Indonesian.
String formatAppointmentStatusId(String status) => switch (status) {
  'requested' => 'Menunggu konfirmasi',
  'confirmed' => 'Terkonfirmasi',
  'declined' => 'Ditolak dokter',
  'cancelled' => 'Dibatalkan',
  'completed' => 'Selesai',
  'no_show' => 'Pasien tidak hadir',
  _ => status,
};

/// Tanggal dan jam lengkap, mis. "27 Des 2026, 14.05" (zona waktu perangkat).
String formatDateTimeId(String? isoString) {
  final dt = isoString == null ? null : DateTime.tryParse(isoString)?.toLocal();
  if (dt == null) return '-';
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  final h = dt.hour.toString().padLeft(2, '0');
  final m = dt.minute.toString().padLeft(2, '0');
  return '${dt.day} ${months[dt.month - 1]} ${dt.year}, $h.$m';
}

/// Pure Dart helper: format ISO timestamp relative to now without external libraries.
String formatRelativeTimeId(String isoString, {DateTime? now}) {
  final dt = DateTime.tryParse(isoString)?.toLocal();
  if (dt == null) return isoString;
  final ref = (now ?? DateTime.now()).toLocal();
  final diff = ref.difference(dt);
  if (diff.inSeconds < 60) return 'Baru saja';
  if (diff.inMinutes < 60) return '${diff.inMinutes} mnt lalu';
  if (diff.inHours < 24) return '${diff.inHours} jam lalu';
  if (diff.inDays < 7) return '${diff.inDays} hari lalu';
  final d = dt.day.toString().padLeft(2, '0');
  final m = dt.month.toString().padLeft(2, '0');
  return '$d/$m/${dt.year}';
}
