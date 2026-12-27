import 'package:flutter/foundation.dart';

import '../../domain/entities/community_entities.dart';
import '../../domain/repositories/i_community_repository.dart';
import '../../domain/services/doctor_application_status.dart';

/// Status panel admin: pengajuan dokter, laporan, dokter aktif, kapasitas, dan log audit.
class AdminDashboardController extends ChangeNotifier {
  AdminDashboardController({required this.repository});

  final ICommunityRepository repository;

  List<AdminApplicationEntity> apps = const [];
  List<AdminReportEntity> postReports = const [];
  List<AdminCommentReportEntity> commentReports = const [];
  List<CommunityMemberEntity> doctors = const [];
  AdminUsageEntity? usage;
  List<AdminAuditLogEntity> auditLogs = const [];
  bool loading = true;
  String? error;

  /// Filter pengajuan: 'pending' atau 'rejected' (sama dengan tab pengajuan web).
  String appFilter = 'pending';
  bool _disposed = false;

  static String _statusOf(AdminApplicationEntity a) =>
      a.member.doctorStatus ?? '';

  List<AdminApplicationEntity> get shownApps =>
      filterDoctorApplications(apps, appFilter, _statusOf);
  int get pendingCount => countApplicationsByStatus(apps, 'pending', _statusOf);
  int get rejectedCount =>
      countApplicationsByStatus(apps, 'rejected', _statusOf);
  int get reportCount => postReports.length + commentReports.length;

  void setAppFilter(String filter) => _update(() => appFilter = filter);

  Future<void> load() async {
    _update(() {
      loading = true;
      error = null;
    });
    try {
      final res = await Future.wait([
        repository.fetchApplicationsTyped(),
        repository.fetchPostReportsTyped(),
        repository.fetchCommentReportsTyped(),
        repository.fetchAdminDoctorsTyped(),
        repository.fetchAdminUsageTyped(),
        repository.fetchAdminAuditTyped(limit: 25),
      ]);
      _update(() {
        apps = res[0] as List<AdminApplicationEntity>;
        postReports = res[1] as List<AdminReportEntity>;
        commentReports = res[2] as List<AdminCommentReportEntity>;
        doctors = res[3] as List<CommunityMemberEntity>;
        usage = res[4] as AdminUsageEntity;
        auditLogs = res[5] as List<AdminAuditLogEntity>;
      });
    } catch (e) {
      _update(() => error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      _update(() => loading = false);
    }
  }

  /// Catatan admin dikirim apa adanya (seperti kolom catatan di web); kosong memakai teks bawaan.
  Future<void> reviewApplication(
    String userId, {
    required bool approve,
    String note = '',
  }) async {
    final text = note.trim();
    await repository.reviewDoctor(
      userId,
      approve,
      text.isNotEmpty
          ? text
          : (approve ? 'Disetujui admin' : 'Perlu verifikasi ulang'),
    );
    await load();
  }

  Future<void> reviewPostReport(String reportId, {required bool hide}) async {
    await repository.reviewReport(reportId, hide);
    await load();
  }

  Future<void> reviewCommentReport(
    String reportId, {
    required bool hide,
  }) async {
    await repository.reviewCommentReport(reportId, hide: hide);
    await load();
  }

  Future<void> toggleDoctorSuspension(CommunityMemberEntity doctor) async {
    final next = doctor.doctorStatus == 'suspended' ? 'verified' : 'suspended';
    await repository.setAdminDoctorStatus(doctor.userId, next);
    await load();
  }

  Future<Uint8List> proofFor(String doctorId) =>
      repository.doctorProof(doctorId);

  void _update(void Function() change) {
    if (_disposed) return;
    change();
    notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}
