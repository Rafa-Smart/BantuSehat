import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../core/widgets/loading/skeleton_refresh.dart';
import '../../domain/entities/community_entities.dart';
import '../../domain/services/doctor_application_status.dart';
import '../state/healty_app_state.dart';
import '../widgets/healty_app_bar.dart';

class AdminDashboardScreen extends StatefulWidget {
  final HealtyAppState appState;

  const AdminDashboardScreen({super.key, required this.appState});

  @override
  State<AdminDashboardScreen> createState() => _AdminDashboardScreenState();
}

class _AdminDashboardScreenState extends State<AdminDashboardScreen> {
  int _tab = 0; // 0: apps, 1: reports, 2: doctors, 3: usage, 4: audit
  List<AdminApplicationEntity> _apps = const [];
  String _appFilter =
      'pending'; // 'pending' | 'rejected' (filter tab pengajuan web)
  List<AdminReportEntity> _postReports = const [];
  List<AdminCommentReportEntity> _commentReports = const [];
  List<CommunityMemberEntity> _doctors = const [];
  AdminUsageEntity? _usage;
  List<AdminAuditLogEntity> _auditLogs = const [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final repo = widget.appState.communityRepository;
      final res = await Future.wait([
        repo.fetchApplicationsTyped(),
        repo.fetchPostReportsTyped(),
        repo.fetchCommentReportsTyped(),
        repo.fetchAdminDoctorsTyped(),
        repo.fetchAdminUsageTyped(),
        repo.fetchAdminAuditTyped(limit: 25),
      ]);
      if (!mounted) return;
      setState(() {
        _apps = res[0] as List<AdminApplicationEntity>;
        _postReports = res[1] as List<AdminReportEntity>;
        _commentReports = res[2] as List<AdminCommentReportEntity>;
        _doctors = res[3] as List<CommunityMemberEntity>;
        _usage = res[4] as AdminUsageEntity;
        _auditLogs = res[5] as List<AdminAuditLogEntity>;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _viewProof(String doctorId) async {
    try {
      final bytes = await widget.appState.communityRepository.doctorProof(
        doctorId,
      );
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
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    // Empat tab dan urutannya sama dengan web: Verifikasi Dokter, Dokter Aktif,
    // Moderasi Laporan, Kapasitas & Log Audit. Indeks `_tab` internal dipertahankan.
    final pendingCount = countApplicationsByStatus(
      _apps,
      'pending',
      _appStatus,
    );
    final reportCount = _postReports.length + _commentReports.length;
    final labels = [
      'Verifikasi Dokter ($pendingCount)',
      'Dokter Aktif (${_doctors.length})',
      'Moderasi Laporan ($reportCount)',
      'Kapasitas & Log Audit',
    ];
    const tabIndexes = [0, 2, 1, 3];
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
          onRefresh: _load,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: [
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: List.generate(
                    labels.length,
                    (i) => Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        label: Text(labels[i]),
                        selected: _tab == tabIndexes[i],
                        onSelected: (_) => setState(() => _tab = tabIndexes[i]),
                      ),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 14),
              if (_error != null)
                FrostedGlassCard(
                  padding: const EdgeInsets.all(14),
                  child: Text(
                    _error!,
                    style: AppTypography.bodySmall.copyWith(
                      color: AppColors.triageRed,
                    ),
                  ),
                )
              else if (_loading && _apps.isEmpty && _usage == null)
                const Center(
                  child: Padding(
                    padding: EdgeInsets.all(32),
                    child: ContentSkeleton(count: 2),
                  ),
                )
              else
                ..._buildTabBody(),
            ],
          ),
        ),
      ),
    );
  }

  String _appStatus(AdminApplicationEntity a) => a.member.doctorStatus ?? '';

  List<AdminApplicationEntity> get _shownApps =>
      filterDoctorApplications(_apps, _appFilter, _appStatus);

  Widget _appFilterChips() {
    final pending = countApplicationsByStatus(_apps, 'pending', _appStatus);
    final rejected = countApplicationsByStatus(_apps, 'rejected', _appStatus);
    return Wrap(
      spacing: 8,
      children: [
        ChoiceChip(
          label: Text('Menunggu ($pending)'),
          selected: _appFilter == 'pending',
          onSelected: (_) => setState(() => _appFilter = 'pending'),
        ),
        ChoiceChip(
          label: Text('Ditolak ($rejected)'),
          selected: _appFilter == 'rejected',
          onSelected: (_) => setState(() => _appFilter = 'rejected'),
        ),
      ],
    );
  }

  List<Widget> _buildTabBody() {
    final repo = widget.appState.communityRepository;
    return switch (_tab) {
      0 => [
        _appFilterChips(),
        const SizedBox(height: 10),
        if (_shownApps.isEmpty)
          _empty('Tidak ada pengajuan pada kategori ini.')
        else
          ..._shownApps.map(
            (app) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: FrostedGlassCard(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      app.member.displayName,
                      style: AppTypography.titleMedium,
                    ),
                    Text(
                      '${app.member.specialty ?? '-'} · STR/SIP: ${app.licenseReference}',
                      style: AppTypography.bodySmall,
                    ),
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 8,
                      children: [
                        if (app.hasProof)
                          OutlinedButton(
                            onPressed: () => _viewProof(app.member.userId),
                            child: const Text('Lihat Bukti'),
                          ),
                        FilledButton(
                          onPressed: () async {
                            await repo.reviewDoctor(
                              app.member.userId,
                              true,
                              'Disetujui admin',
                            );
                            await _load();
                          },
                          child: const Text('Setujui'),
                        ),
                        OutlinedButton(
                          onPressed: () async {
                            await repo.reviewDoctor(
                              app.member.userId,
                              false,
                              'Perlu verifikasi ulang',
                            );
                            await _load();
                          },
                          child: const Text('Tolak'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
      ],
      1 => [
        Text(
          'Laporan Postingan (${_postReports.length})',
          style: AppTypography.titleMedium,
        ),
        const SizedBox(height: 8),
        if (_postReports.isEmpty)
          _empty('Tidak ada laporan postingan.')
        else
          for (final r in _postReports)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: FrostedGlassCard(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Alasan: ${r.reason}',
                      style: AppTypography.titleMedium,
                    ),
                    if (r.postCaption != null)
                      Text(r.postCaption!, style: AppTypography.bodySmall),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        FilledButton(
                          onPressed: () async {
                            await repo.reviewReport(r.id, true);
                            await _load();
                          },
                          child: const Text('Sembunyikan'),
                        ),
                        const SizedBox(width: 8),
                        OutlinedButton(
                          onPressed: () async {
                            await repo.reviewReport(r.id, false);
                            await _load();
                          },
                          child: const Text('Abaikan'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
        const SizedBox(height: 14),
        Text(
          'Laporan Komentar (${_commentReports.length})',
          style: AppTypography.titleMedium,
        ),
        const SizedBox(height: 8),
        if (_commentReports.isEmpty)
          _empty('Tidak ada laporan komentar.')
        else
          for (final cr in _commentReports)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: FrostedGlassCard(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Alasan: ${cr.reason}',
                      style: AppTypography.titleMedium,
                    ),
                    if (cr.commentBody != null)
                      Text(cr.commentBody!, style: AppTypography.bodySmall),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        FilledButton(
                          onPressed: () async {
                            await repo.reviewCommentReport(cr.id, hide: true);
                            await _load();
                          },
                          child: const Text('Sembunyikan'),
                        ),
                        const SizedBox(width: 8),
                        OutlinedButton(
                          onPressed: () async {
                            await repo.reviewCommentReport(cr.id, hide: false);
                            await _load();
                          },
                          child: const Text('Abaikan'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
      ],
      2 =>
        _doctors.isEmpty
            ? [_empty('Belum ada dokter terdaftar.')]
            : _doctors
                  .map(
                    (doc) => Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: FrostedGlassCard(
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    doc.displayName,
                                    style: AppTypography.titleMedium,
                                  ),
                                  Text(
                                    '${doc.specialty ?? '-'} · Status: ${doc.doctorStatus ?? doc.role}',
                                    style: AppTypography.caption,
                                  ),
                                ],
                              ),
                            ),
                            OutlinedButton(
                              onPressed: () async {
                                final nextStatus =
                                    doc.doctorStatus == 'suspended'
                                    ? 'verified'
                                    : 'suspended';
                                await repo.setAdminDoctorStatus(
                                  doc.userId,
                                  nextStatus,
                                );
                                await _load();
                              },
                              child: Text(
                                doc.doctorStatus == 'suspended'
                                    ? 'Aktifkan'
                                    : 'Nonaktifkan',
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  )
                  .toList(),
      3 => [
        if (_usage != null)
          FrostedGlassCard(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('KUOTA VIDEO DAILY.CO', style: AppTypography.eyebrow),
                const SizedBox(height: 6),
                Text(
                  'Bulan: ${_usage!.month}',
                  style: AppTypography.titleMedium,
                ),
                const SizedBox(height: 6),
                Text(
                  'Sesi terpesan: ${_usage!.reservedSessions} / ${_usage!.bookingLimit}',
                  style: AppTypography.bodyMedium,
                ),
                Text(
                  'Sisa kuota sesi: ${_usage!.remainingBookingSlots}',
                  style: AppTypography.bodyMedium,
                ),
                Text(
                  'Estimasi menit peserta: ${_usage!.estimatedParticipantMinutes} menit',
                  style: AppTypography.bodySmall,
                ),
              ],
            ),
          ),
        ..._auditSection(),
      ],
      _ => const [],
    };
  }

  /// Log audit (tab terakhir), setelah kartu kapasitas, seperti web.
  List<Widget> _auditSection() => _auditLogs.isEmpty
      ? [_empty('Belum ada catatan audit.')]
      : _auditLogs
            .map(
              (log) => Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: FrostedGlassCard(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${log.action} · ${log.actorName}',
                        style: AppTypography.titleMedium,
                      ),
                      if (log.detail.isNotEmpty)
                        Text(log.detail, style: AppTypography.bodySmall),
                      Text(
                        formatRelativeTimeId(log.createdAt),
                        style: AppTypography.caption,
                      ),
                    ],
                  ),
                ),
              ),
            )
            .toList();

  Widget _empty(String msg) => FrostedGlassCard(
    padding: const EdgeInsets.all(16),
    child: Text(msg, style: AppTypography.bodySmall),
  );
}
