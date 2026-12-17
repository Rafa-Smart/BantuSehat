import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/button_in_button.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/di/service_locator.dart';
import '../../core/widgets/glass_segmented_control.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../core/widgets/loading/skeleton_refresh.dart';
import '../../domain/entities/community_entities.dart';
import '../../domain/services/consultation_timing.dart';
import '../controllers/doctor_application_controller.dart';
import '../state/healty_app_state.dart';
import '../../domain/services/soap_share_token_parser.dart';
import '../widgets/community/doctor_calendar_tab.dart';
import '../widgets/doctor_application_card.dart';
import 'shared_soap_screen.dart';
import 'consultation_video_screen.dart';
import 'doctor_handshake_review_screen.dart';
import 'doctor_soap_screen.dart';
import '../widgets/healty_app_bar.dart';

class DoctorDashboardScreen extends StatefulWidget {
  final HealtyAppState appState;

  const DoctorDashboardScreen({super.key, required this.appState});

  @override
  State<DoctorDashboardScreen> createState() => _DoctorDashboardScreenState();
}

class _DoctorDashboardScreenState extends State<DoctorDashboardScreen> {
  CommunityMemberEntity? _me;
  List<DoctorSlotEntity> _slots = const [];
  List<AppointmentEntity> _appointments = const [];
  String _tab = 'appointments';
  bool _loading = true;
  String? _error;
  late final DoctorApplicationController _apply;

  @override
  void initState() {
    super.initState();
    _apply = ServiceLocator.doctorApplicationController(
      repository: widget.appState.communityRepository,
      reload: _load,
    );
    unawaited(_load());
  }

  @override
  void dispose() {
    _apply.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final me = await widget.appState.communityRepository.fetchMeTyped();
      final appointments = await widget.appState.communityRepository
          .fetchAppointmentsTyped();
      final slots = me.isDoctor
          ? await widget.appState.communityRepository.fetchDoctorSlotsTyped(
              me.userId,
            )
          : const <DoctorSlotEntity>[];
      if (!mounted) return;
      setState(() {
        _me = me;
        _appointments = appointments;
        _slots = slots;
      });
      _apply.update(
        role: me.role,
        doctorStatus: me.doctorStatus,
        note: me.verificationNote,
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _createSlots(SlotBatch batch) async {
    await widget.appState.communityRepository.createSlots(batch);
    await _load();
    _notice('${batch.starts.length} jadwal ditambahkan ke kalender.');
  }

  Future<void> _closeSlot(String slotId) async {
    await widget.appState.communityRepository.closeSlot(slotId);
    await _load();
    _notice('Jadwal ditutup.');
  }

  void _notice(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  AppointmentTiming _timingOf(AppointmentEntity appt) =>
      getAppointmentTimeState(
        startsAt: DateTime.tryParse(appt.slot?.startsAt ?? ''),
        endsAt: DateTime.tryParse(appt.slot?.endsAt ?? ''),
        nowMs: DateTime.now().millisecondsSinceEpoch,
      );

  /// Selesai hanya bisa ditandai saat sesi sudah siap, berjalan, atau berakhir (seperti web).
  bool _canComplete(AppointmentEntity appt) {
    final state = _timingOf(appt).state;
    return state == AppointmentTimeState.ready ||
        state == AppointmentTimeState.live ||
        state == AppointmentTimeState.ended;
  }

  Future<void> _act(String id, String action) async {
    try {
      await widget.appState.communityRepository.act(id, action);
      await _load();
    } catch (e) {
      _notice(e.toString().replaceFirst('Exception: ', ''));
    }
  }

  Future<void> _editDoctorNote(AppointmentEntity appt) async {
    final ctrl = TextEditingController(text: appt.doctorNote);
    final note = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Catatan Medis Konsultasi'),
        content: TextField(
          controller: ctrl,
          maxLines: 4,
          decoration: const InputDecoration(
            hintText: 'Tulis ringkasan anjuran atau tindak lanjut...',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Batal'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, ctrl.text.trim()),
            child: const Text('Simpan'),
          ),
        ],
      ),
    );
    ctrl.dispose();
    if (note == null) return;
    await widget.appState.communityRepository.saveAppointmentNote(
      appt.id,
      note,
    );
    await _load();
  }

  Future<void> _openSharedSoapDialog() async {
    final controller = TextEditingController();
    final link = await showDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Buka SOAP bersama'),
        content: TextField(
          controller: controller,
          autofocus: true,
          decoration: const InputDecoration(
            labelText: 'Tempel tautan SOAP dari pasien',
            hintText: 'https://…/soap/share#token=…',
          ),
          minLines: 1,
          maxLines: 3,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('Batal'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(controller.text),
            child: const Text('Buka'),
          ),
        ],
      ),
    );
    controller.dispose();
    if (!mounted || link == null) return;
    final token = extractSoapShareToken(link);
    if (token == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Tautan SOAP tidak valid. Minta pasien membagikan ulang.',
          ),
        ),
      );
      return;
    }
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => SharedSoapScreen(
          token: token,
          auth: widget.appState.authRepository,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final me = _me;
    return GlassBackdrop(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: HealtyAppBar(
          showSos: false,
          backgroundColor: Colors.transparent,
          elevation: 0,
          title: Text('Portal Dokter', style: AppTypography.titleLarge),
          actions: [
            if (me?.isDoctor == true)
              IconButton(
                tooltip: 'Muat ulang janji',
                onPressed: _loading ? null : _load,
                icon: const Icon(Icons.refresh_rounded),
              ),
            IconButton(
              tooltip: 'Buka Portal Periksa PIN Pasien',
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) =>
                      DoctorHandshakeReviewScreen(appState: widget.appState),
                ),
              ),
              icon: const Icon(Icons.qr_code_scanner_rounded),
            ),
            IconButton(
              tooltip: 'Buka SOAP bersama dari tautan pasien',
              onPressed: _openSharedSoapDialog,
              icon: const Icon(Icons.link_rounded),
            ),
          ],
        ),
        body: SkeletonRefresh(
          onRefresh: _load,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
            children: [
              FrostedGlassCard(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('RUANG PRAKTIK DOKTER', style: AppTypography.eyebrow),
                    const SizedBox(height: 4),
                    Text(
                      me?.displayName ?? 'Dokter BantuSehat',
                      style: AppTypography.titleLarge,
                    ),
                    if (me?.specialty?.isNotEmpty == true)
                      Text(me!.specialty!, style: AppTypography.bodySmall),
                    const SizedBox(height: 12),
                    ButtonInButton(
                      label: 'Periksa PIN Handshake Pasien (/periksa)',
                      onPressed: () => Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => DoctorHandshakeReviewScreen(
                            appState: widget.appState,
                          ),
                        ),
                      ),
                    ),
                    if (me?.isDoctor == true ||
                        (me?.isDoctorApplicant == true &&
                            me?.doctorStatus == 'pending')) ...[
                      const SizedBox(height: 8),
                      ButtonInButton(
                        label: 'Pindai QR dan riwayat SOAP',
                        onPressed: () => Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) => DoctorSoapScreen(
                              auth: widget.appState.authRepository!,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 8),
                      ButtonInButton(
                        label: 'Buka SOAP dari tautan pasien',
                        onPressed: _openSharedSoapDialog,
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 14),
              if (me != null) ...[
                DoctorApplicationCard(
                  controller: _apply,
                  member: me,
                  onLeaveDoctorMode: () =>
                      widget.appState.setDoctorIntent(false),
                ),
                const SizedBox(height: 14),
              ],
              GlassSegmentedControl(
                items: [
                  (
                    label: 'Janji Temu (${_appointments.length})',
                    icon: Icons.calendar_today_outlined,
                  ),
                  (
                    label: 'Slot Jadwal (${_slots.length})',
                    icon: Icons.schedule_outlined,
                  ),
                ],
                selectedIndex: _tab == 'slots' ? 1 : 0,
                onChanged: (idx) =>
                    setState(() => _tab = idx == 1 ? 'slots' : 'appointments'),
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
              else if (_loading && me == null)
                const Center(
                  child: Padding(
                    padding: EdgeInsets.all(32),
                    child: ContentSkeleton(count: 2),
                  ),
                )
              else if (_tab == 'slots')
                DoctorCalendarTab(
                  slots: _slots,
                  appointments: _appointments,
                  onCreate: _createSlots,
                  onClose: _closeSlot,
                )
              else ...[
                if (_appointments.isEmpty)
                  FrostedGlassCard(
                    padding: const EdgeInsets.all(16),
                    child: Text(
                      'Belum ada permintaan konsultasi dari pasien.',
                      style: AppTypography.bodySmall,
                    ),
                  )
                else
                  for (final appt in _appointments)
                    Padding(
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
                                    appt.patientName ?? 'Pasien',
                                    style: AppTypography.titleMedium,
                                  ),
                                ),
                                Text(
                                  formatAppointmentStatusId(appt.status),
                                  style: AppTypography.caption.copyWith(
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.sky600,
                                  ),
                                ),
                              ],
                            ),
                            if (appt.slot != null)
                              Text(
                                formatRelativeTimeId(appt.slot!.startsAt),
                                style: AppTypography.caption,
                              ),
                            if (appt.note.isNotEmpty) ...[
                              const SizedBox(height: 6),
                              Text(
                                'Keluhan: ${appt.note}',
                                style: AppTypography.bodySmall,
                              ),
                            ],
                            const SizedBox(height: 10),
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              children: [
                                if (appt.status == 'requested') ...[
                                  FilledButton(
                                    onPressed:
                                        _timingOf(appt).state ==
                                            AppointmentTimeState.upcoming
                                        ? () => _act(appt.id, 'confirm')
                                        : null,
                                    child: const Text('Terima'),
                                  ),
                                  OutlinedButton(
                                    onPressed: () => _act(appt.id, 'decline'),
                                    child: const Text('Tolak'),
                                  ),
                                ],
                                if (appt.status == 'confirmed') ...[
                                  if (appt.slot?.isInPerson == false &&
                                      _timingOf(appt).state !=
                                          AppointmentTimeState.ended)
                                    FilledButton.icon(
                                      onPressed: () =>
                                          Navigator.of(context).push(
                                            MaterialPageRoute<void>(
                                              builder: (_) =>
                                                  ConsultationVideoScreen(
                                                    appState: widget.appState,
                                                    appointmentId: appt.id,
                                                  ),
                                            ),
                                          ),
                                      icon: const Icon(
                                        Icons.video_call_rounded,
                                        size: 16,
                                      ),
                                      label: Text(
                                        _timingOf(appt).state ==
                                                AppointmentTimeState.upcoming
                                            ? 'Buka ruang tunggu'
                                            : 'Masuk Video',
                                      ),
                                    ),
                                  if (_canComplete(appt))
                                    OutlinedButton(
                                      onPressed: () =>
                                          _act(appt.id, 'complete'),
                                      child: const Text('Selesaikan'),
                                    ),
                                ],
                                OutlinedButton.icon(
                                  onPressed: () => _editDoctorNote(appt),
                                  icon: const Icon(
                                    Icons.edit_note_rounded,
                                    size: 16,
                                  ),
                                  label: const Text('Catatan'),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
