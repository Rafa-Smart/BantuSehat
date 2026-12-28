import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/widgets/glass_segmented_control.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../core/widgets/loading/skeleton_refresh.dart';
import '../../core/widgets/sectioned_lazy_list.dart';
import '../../domain/entities/community_entities.dart';
import '../../domain/services/consultation_timing.dart';
import '../../core/di/service_locator.dart';
import '../state/healty_app_state.dart';
import '../widgets/consultation/consultation_soap_list.dart';
import 'consultation_video_screen.dart';
import '../widgets/community/doctor_booking_flow.dart';
import '../widgets/community/patient_doctor_finder.dart';
import '../widgets/healty_app_bar.dart';
import 'member_profile_screen.dart';

class PatientConsultationsScreen extends StatefulWidget {
  final HealtyAppState appState;

  const PatientConsultationsScreen({super.key, required this.appState});

  @override
  State<PatientConsultationsScreen> createState() =>
      _PatientConsultationsScreenState();
}

class _PatientConsultationsScreenState
    extends State<PatientConsultationsScreen> {
  List<AppointmentEntity> _items = const [];
  String _filter = 'active';
  bool _loading = true;
  String? _error;
  DateTime _now = DateTime.now();
  Timer? _ticker;
  Timer? _refreshTimer;
  bool _fetching = false;

  @override
  void initState() {
    super.initState();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() => _now = DateTime.now());
    });
    _refreshTimer = Timer.periodic(const Duration(seconds: 10), (_) {
      if (ModalRoute.of(context)?.isCurrent == true &&
          _items.any(
            (item) => ['requested', 'confirmed'].contains(item.status),
          )) {
        unawaited(_load(background: true));
      }
    });
    unawaited(_load());
  }

  @override
  void dispose() {
    _ticker?.cancel();
    _refreshTimer?.cancel();
    super.dispose();
  }

  Future<void> _load({bool background = false}) async {
    if (!mounted || _fetching) return;
    _fetching = true;
    if (!background) setState(() => _loading = true);
    try {
      final list = await widget.appState.communityRepository
          .fetchAppointmentsTyped();
      if (!mounted) return;
      setState(() {
        _items = list;
        _error = null;
      });
    } catch (e) {
      if (!mounted || background) return;
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      _fetching = false;
      if (mounted && !background) setState(() => _loading = false);
    }
  }

  Future<void> _openVideo(String appointmentId) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ConsultationVideoScreen(
          appState: widget.appState,
          appointmentId: appointmentId,
        ),
      ),
    );
    if (mounted) await _load(background: true);
  }

  Future<void> _cancel(String id) async {
    try {
      await widget.appState.communityRepository.act(id, 'cancel');
      await _load();
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
      );
    }
  }

  static const _filters = ['active', 'past', 'saved', 'finder'];

  int _selectedIndex() => _filters.indexOf(_filter);

  Future<void> _toggleSaved(AppointmentEntity item, bool saved) async {
    try {
      await widget.appState.communityRepository.setNoteSaved(item.id, saved);
      await _load(background: true);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            saved
                ? 'Hasil konsultasi disimpan di tab Hasil.'
                : 'Hasil konsultasi dilepas dari simpanan.',
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.toString().replaceFirst('Exception: ', ''))),
      );
    }
  }

  void _openProfile(CommunityMemberEntity doctor) => Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) => MemberProfileScreen(
        appState: widget.appState,
        memberId: doctor.userId,
      ),
    ),
  );

  Future<void> _openSchedule(CommunityMemberEntity doctor) async {
    await showDoctorBookingSheet(
      context,
      repository: widget.appState.communityRepository,
      doctor: doctor,
      onOpenConsultations: () {
        setState(() => _filter = 'active');
        unawaited(_load());
      },
    );
    if (mounted) unawaited(_load(background: true));
  }

  @override
  Widget build(BuildContext context) {
    final active = _items
        .where((a) => a.status == 'requested' || a.status == 'confirmed')
        .toList(growable: false);
    final past = _items
        .where(
          (a) =>
              a.status == 'completed' ||
              a.status == 'cancelled' ||
              a.status == 'declined' ||
              a.status == 'no_show',
        )
        .toList(growable: false);
    final saved = _items
        .where((a) => a.noteSavedByPatient)
        .toList(growable: false);
    final finding = _filter == 'finder';
    final shown = switch (_filter) {
      'past' => past,
      'saved' => saved,
      _ => active,
    };
    // Akun dokter memakai layar yang sama, tetapi bukan pemesan: jangan tawarkan "Cari dokter".
    final isDoctorAccount = widget.appState.memberRole == 'doctor';

    return GlassBackdrop(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: HealtyAppBar(
          title: 'Konsultasi Saya',
          actions: [
            IconButton(
              tooltip: 'Muat ulang janji',
              onPressed: _loading ? null : () => _load(),
              icon: const Icon(Icons.refresh_rounded),
            ),
          ],
        ),
        body: SkeletonRefresh(
          onRefresh: _load,
          child: SectionedLazyList(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            itemCount: _error == null && !finding ? shown.length : 0,
            itemBuilder: (_, index) => _buildAppointmentCard(shown[index]),
            header: [
              GlassSegmentedControl(
                items: [
                  (
                    label: 'Aktif (${active.length})',
                    icon: Icons.upcoming_outlined,
                  ),
                  (
                    label: 'Riwayat (${past.length})',
                    icon: Icons.history_rounded,
                  ),
                  if (!isDoctorAccount)
                    (
                      label: 'Hasil (${saved.length})',
                      icon: Icons.bookmark_border_rounded,
                    ),
                  if (!isDoctorAccount)
                    (label: 'Cari Dokter', icon: Icons.search_rounded),
                ],
                selectedIndex: _selectedIndex(),
                onChanged: (idx) => setState(() => _filter = _filters[idx]),
              ),
              const SizedBox(height: 14),
              if (finding)
                PatientDoctorFinder(
                  repository: widget.appState.communityRepository,
                  onOpenProfile: _openProfile,
                  onOpenSchedule: _openSchedule,
                )
              else if (_error != null)
                FrostedGlassCard(
                  padding: const EdgeInsets.all(14),
                  child: Text(
                    _error!,
                    style: AppTypography.bodySmall.copyWith(
                      color: AppColors.triageRed,
                    ),
                  ),
                )
              else if (_loading && _items.isEmpty)
                const Center(
                  child: Padding(
                    padding: EdgeInsets.all(32),
                    child: ContentSkeleton(count: 2),
                  ),
                )
              else if (shown.isEmpty)
                FrostedGlassCard(
                  padding: const EdgeInsets.all(18),
                  child: Text(
                    _filter == 'past'
                        ? 'Belum ada riwayat konsultasi.'
                        : _filter == 'saved'
                        ? 'Belum ada hasil tersimpan. Saat dokter membagikan catatan, tekan "Simpan hasil konsultasi".'
                        : isDoctorAccount
                        ? 'Belum ada janji aktif. Pasien yang memesan jadwal Anda akan muncul di sini.'
                        : 'Belum ada jadwal konsultasi aktif. Pilih dokter di Direktori Komunitas untuk memesan sesi.',
                    style: AppTypography.bodyMedium,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildAppointmentCard(AppointmentEntity item) {
    final startsAt = item.slot?.startsAt ?? '';
    final timing = getAppointmentTimeState(
      startsAt: DateTime.tryParse(startsAt),
      endsAt: DateTime.tryParse(item.slot?.endsAt ?? ''),
      nowMs: _now.millisecondsSinceEpoch,
    );
    final canJoin =
        item.status == 'confirmed' &&
        item.slot?.isInPerson == false &&
        (timing.state == AppointmentTimeState.ready ||
            timing.state == AppointmentTimeState.live);
    final canCancel =
        (item.status == 'requested' || item.status == 'confirmed') &&
        timing.state == AppointmentTimeState.upcoming;
    final statusColor = switch (item.status) {
      'confirmed' => AppColors.triageGreen,
      'requested' => AppColors.amber600,
      'completed' => AppColors.sky600,
      _ => AppColors.triageRed,
    };

    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: FrostedGlassCard(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    item.doctorName ?? 'Dokter',
                    style: AppTypography.titleMedium,
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: statusColor.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    formatAppointmentStatusId(item.status),
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: statusColor,
                    ),
                  ),
                ),
              ],
            ),
            if (item.doctorSpecialty?.isNotEmpty == true)
              Text(item.doctorSpecialty!, style: AppTypography.caption),
            if (startsAt.isNotEmpty) ...[
              const SizedBox(height: 6),
              Row(
                children: [
                  const Icon(
                    Icons.schedule_rounded,
                    size: 15,
                    color: AppColors.textMuted,
                  ),
                  const SizedBox(width: 6),
                  Text(
                    formatRelativeTimeId(startsAt),
                    style: AppTypography.bodySmall,
                  ),
                ],
              ),
            ],
            if (item.note.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text('Keluhan: ${item.note}', style: AppTypography.bodySmall),
            ],
            if (item.doctorNote.isNotEmpty) ...[
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AppColors.sky100,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            'Catatan Dokter',
                            style: AppTypography.bodySmall.copyWith(
                              color: AppColors.navy800,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                        item.noteSavedByPatient
                            ? FilledButton.icon(
                                key: Key('note-saved-${item.id}'),
                                onPressed: () => _toggleSaved(item, false),
                                icon: const Icon(Icons.check_rounded, size: 16),
                                label: const Text('Tersimpan'),
                              )
                            : OutlinedButton.icon(
                                key: Key('note-save-${item.id}'),
                                onPressed: () => _toggleSaved(item, true),
                                icon: const Icon(
                                  Icons.bookmark_add_outlined,
                                  size: 16,
                                ),
                                label: const Text('Simpan hasil'),
                              ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      item.doctorNote,
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.navy800,
                      ),
                    ),
                  ],
                ),
              ),
            ],
            if (item.status == 'confirmed' || item.status == 'completed') ...[
              const SizedBox(height: 8),
              Align(
                alignment: Alignment.centerLeft,
                child: OutlinedButton.icon(
                  key: Key('soap-sent-${item.id}'),
                  onPressed: () => showConsultationSoapSheet(
                    context,
                    loader: ServiceLocator.soapSharingRepository(
                      auth: widget.appState.authRepository!,
                    ).consultationHistory,
                    appointmentId: item.id,
                    title: 'SOAP yang saya kirim',
                    emptyText:
                        'Anda belum mengirim SOAP di konsultasi ini. Kirim dari ruang video saat sesi berlangsung.',
                  ),
                  icon: const Icon(Icons.description_outlined, size: 16),
                  label: const Text('Lihat SOAP yang saya kirim'),
                ),
              ),
            ],
            if (item.status == 'confirmed' || item.status == 'requested') ...[
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  if (canJoin)
                    FilledButton.icon(
                      onPressed: () => _openVideo(item.id),
                      icon: const Icon(Icons.video_call_rounded, size: 18),
                      label: const Text('Masuk ruang video'),
                    )
                  else if (item.status == 'confirmed' &&
                      item.slot?.isInPerson == false &&
                      timing.state == AppointmentTimeState.upcoming)
                    OutlinedButton.icon(
                      onPressed: () => _openVideo(item.id),
                      icon: const Icon(
                        Icons.hourglass_bottom_rounded,
                        size: 18,
                      ),
                      label: Text(
                        'Buka ruang tunggu (buka dalam ${formatCountdown(timing.msUntilOpen)})',
                      ),
                    )
                  else if (item.status == 'confirmed' &&
                      item.slot?.isInPerson == false)
                    Text(
                      'Waktu sesi telah berakhir.',
                      style: AppTypography.bodySmall,
                    ),
                  if (item.status == 'confirmed' &&
                      item.slot?.isInPerson == true)
                    Text(
                      item.slot!.location.isEmpty
                          ? 'Janji tatap muka'
                          : 'Lokasi: ${item.slot!.location}',
                      style: AppTypography.bodySmall,
                    ),
                  if (canCancel)
                    OutlinedButton(
                      onPressed: () => _cancel(item.id),
                      child: const Text('Batalkan janji'),
                    ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}
