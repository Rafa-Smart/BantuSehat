import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/button_in_button.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/di/service_locator.dart';
import '../../core/widgets/glass_segmented_control.dart';
import '../../domain/entities/community_entities.dart';
import '../../domain/services/consultation_timing.dart';
import '../controllers/doctor_application_controller.dart';
import '../state/healty_app_state.dart';
import '../widgets/doctor_application_card.dart';
import 'consultation_video_screen.dart';
import 'doctor_handshake_review_screen.dart';
import 'doctor_soap_screen.dart';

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

  Future<void> _addSlot() async {
    final date = await showDatePicker(
      context: context,
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 30)),
      initialDate: DateTime.now(),
    );
    if (date == null || !mounted) return;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.now(),
    );
    if (time == null || !mounted) return;
    final scheduled = DateTime(
      date.year,
      date.month,
      date.day,
      time.hour,
      time.minute,
    );
    await widget.appState.communityRepository.createSlots(
      SlotBatch(
        starts: [scheduled],
        durationMinutes: 20,
        kind: DoctorSlotEntity.kindVideo,
      ),
    );
    await _load();
  }

  AppointmentTiming _timingOf(AppointmentEntity appt) => getAppointmentTimeState(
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
    await widget.appState.communityRepository.act(id, action);
    await _load();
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

  @override
  Widget build(BuildContext context) {
    final me = _me;
    return GlassBackdrop(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          elevation: 0,
          title: Text('Portal Dokter', style: AppTypography.titleLarge),
          actions: [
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
          ],
        ),
        body: RefreshIndicator(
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
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 14),
              if (me != null) ...[
                DoctorApplicationCard(controller: _apply, member: me),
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
                    child: CircularProgressIndicator(),
                  ),
                )
              else if (_tab == 'slots') ...[
                ButtonInButton(
                  label: '+ Tambah Slot Konsultasi (20 Menit)',
                  onPressed: _addSlot,
                ),
                const SizedBox(height: 12),
                if (_slots.isEmpty)
                  FrostedGlassCard(
                    padding: const EdgeInsets.all(16),
                    child: Text(
                      'Belum ada slot konsultasi terbuka.',
                      style: AppTypography.bodySmall,
                    ),
                  )
                else
                  for (final slot in _slots)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: FrostedGlassCard(
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          children: [
                            const Icon(
                              Icons.event_available_rounded,
                              color: AppColors.teal700,
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Text(
                                formatRelativeTimeId(slot.startsAt),
                                style: AppTypography.titleMedium,
                              ),
                            ),
                            IconButton(
                              tooltip: 'Tutup slot',
                              onPressed: () async {
                                await widget.appState.communityRepository
                                    .closeSlot(slot.id);
                                await _load();
                              },
                              icon: const Icon(
                                Icons.delete_outline_rounded,
                                color: AppColors.rose600,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
              ] else ...[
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
                                  FilledButton.icon(
                                    onPressed: () => Navigator.of(context).push(
                                      MaterialPageRoute<void>(
                                        builder: (_) => ConsultationVideoScreen(
                                          appState: widget.appState,
                                          appointmentId: appt.id,
                                        ),
                                      ),
                                    ),
                                    icon: const Icon(
                                      Icons.video_call_rounded,
                                      size: 16,
                                    ),
                                    label: const Text('Masuk Video'),
                                  ),
                                  if (_canComplete(appt))
                                  OutlinedButton(
                                    onPressed: () => _act(appt.id, 'complete'),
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
