import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../core/widgets/loading/skeleton_refresh.dart';
import '../controllers/admin_dashboard_controller.dart';
import '../state/healty_app_state.dart';
import '../widgets/admin/admin_applications_tab.dart';
import '../widgets/admin/admin_capacity_tab.dart';
import '../widgets/admin/admin_doctors_tab.dart';
import '../widgets/admin/admin_reports_tab.dart';
import '../widgets/healty_app_bar.dart';

/// Empat tab panel admin, urutannya sama dengan web.
enum _AdminTab { applications, doctors, reports, capacity }

class AdminDashboardScreen extends StatefulWidget {
  final HealtyAppState appState;

  const AdminDashboardScreen({super.key, required this.appState});

  @override
  State<AdminDashboardScreen> createState() => _AdminDashboardScreenState();
}

class _AdminDashboardScreenState extends State<AdminDashboardScreen> {
  late final AdminDashboardController _admin = AdminDashboardController(
    repository: widget.appState.communityRepository,
  );
  _AdminTab _tab = _AdminTab.applications;

  @override
  void initState() {
    super.initState();
    unawaited(_admin.load());
  }

  @override
  void dispose() {
    _admin.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function() action) async {
    try {
      await action();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
      );
    }
  }

  Future<void> _viewProof(String doctorId) async {
    await _run(() async {
      final bytes = await _admin.proofFor(doctorId);
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Bukti STR / SIP Dokter'),
          content: Image.memory(bytes, fit: BoxFit.contain),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Tutup'),
            ),
          ],
        ),
      );
    });
  }

  String _tabLabel(_AdminTab tab) => switch (tab) {
    _AdminTab.applications => 'Verifikasi Dokter (${_admin.pendingCount})',
    _AdminTab.doctors => 'Dokter Aktif (${_admin.doctors.length})',
    _AdminTab.reports => 'Moderasi Laporan (${_admin.reportCount})',
    _AdminTab.capacity => 'Kapasitas & Log Audit',
  };

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _admin,
      builder: (context, _) {
        final firstLoad =
            _admin.loading && _admin.apps.isEmpty && _admin.usage == null;
        return GlassBackdrop(
          child: Scaffold(
            backgroundColor: Colors.transparent,
            appBar: HealtyAppBar(
              showSos: false,
              backgroundColor: Colors.transparent,
              elevation: 0,
              title: Text('Panel Admin', style: AppTypography.titleLarge),
            ),
            body: SkeletonRefresh(
              onRefresh: _admin.load,
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
                children: [
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        for (final tab in _AdminTab.values)
                          Padding(
                            padding: const EdgeInsets.only(right: 8),
                            child: ChoiceChip(
                              label: Text(_tabLabel(tab)),
                              selected: _tab == tab,
                              onSelected: (_) => setState(() => _tab = tab),
                            ),
                          ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  if (_admin.error != null)
                    FrostedGlassCard(
                      padding: const EdgeInsets.all(14),
                      child: Text(
                        _admin.error!,
                        style: AppTypography.bodySmall.copyWith(
                          color: AppColors.triageRed,
                        ),
                      ),
                    )
                  else if (firstLoad)
                    const Center(
                      child: Padding(
                        padding: EdgeInsets.all(32),
                        child: ContentSkeleton(count: 2),
                      ),
                    )
                  else
                    _buildTab(),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  Widget _buildTab() => switch (_tab) {
    _AdminTab.applications => AdminApplicationsTab(
      shown: _admin.shownApps,
      pendingCount: _admin.pendingCount,
      rejectedCount: _admin.rejectedCount,
      filter: _admin.appFilter,
      onFilter: _admin.setAppFilter,
      onViewProof: _viewProof,
      onReview: (userId, {required approve}) =>
          _run(() => _admin.reviewApplication(userId, approve: approve)),
    ),
    _AdminTab.doctors => AdminDoctorsTab(
      doctors: _admin.doctors,
      onToggleSuspension: (doc) =>
          _run(() => _admin.toggleDoctorSuspension(doc)),
    ),
    _AdminTab.reports => AdminReportsTab(
      postReports: _admin.postReports,
      commentReports: _admin.commentReports,
      onPostReview: (id, {required hide}) =>
          _run(() => _admin.reviewPostReport(id, hide: hide)),
      onCommentReview: (id, {required hide}) =>
          _run(() => _admin.reviewCommentReport(id, hide: hide)),
    ),
    _AdminTab.capacity => AdminCapacityTab(
      usage: _admin.usage,
      auditLogs: _admin.auditLogs,
    ),
  };
}
