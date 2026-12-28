import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/di/service_locator.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../core/widgets/loading/app_skeleton.dart';
import '../../../domain/entities/community_entities.dart';
import '../../controllers/doctor_workspace_controller.dart';
import '../../state/healty_app_state.dart';
import '../../../domain/services/doctor_appointment_tabs.dart';
import '../../widgets/doctor/doctor_appointment_card.dart';
import '../../widgets/doctor/doctor_appointment_tab_bar.dart';
import '../../widgets/doctor/doctor_only_notice.dart';
import '../../widgets/doctor/doctor_workspace_scaffold.dart';
import '../../widgets/consultation/consultation_note_sheet.dart';
import '../consultation_video_screen.dart';

/// Menu "Permintaan konsultasi": tinjau dan proses janji pasien.
class DoctorRequestsScreen extends StatefulWidget {
  final HealtyAppState appState;

  const DoctorRequestsScreen({super.key, required this.appState});

  @override
  State<DoctorRequestsScreen> createState() => _DoctorRequestsScreenState();
}

class _DoctorRequestsScreenState extends State<DoctorRequestsScreen> {
  late final DoctorWorkspaceController _ws = DoctorWorkspaceController(
    repository: widget.appState.communityRepository,
  );

  DoctorAppointmentTab _tab = DoctorAppointmentTab.requested;

  @override
  void initState() {
    super.initState();
    unawaited(_ws.load());
  }

  @override
  void dispose() {
    _ws.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function() action) async {
    try {
      await action();
    } catch (e) {
      if (!mounted) return;
      showDoctorNotice(context, e.toString().replaceFirst('Exception: ', ''));
    }
  }

  Future<void> _editNote(AppointmentEntity appt) => showConsultationNoteSheet(
    context,
    appointment: appt,
    soapLoader: ServiceLocator.soapSharingRepository(
      auth: widget.appState.authRepository!,
    ).consultationHistory,
    onSave: (note, share) => _ws.saveNote(appt.id, note, share: share),
  );

  /// Setelah ruang video ditutup, daftar dimuat ulang agar status (mis. selesai) ikut berubah.
  Future<void> _openVideo(AppointmentEntity appt) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ConsultationVideoScreen(
          appState: widget.appState,
          appointmentId: appt.id,
        ),
      ),
    );
    if (mounted) await _ws.load();
  }

  Future<void> _act(AppointmentEntity appt, String action) => _run(() async {
    await _ws.act(appt.id, action);
    if (mounted) setState(() => _tab = tabAfterDoctorAction(action));
  });

  List<Widget> _cards() {
    final items = filterDoctorAppointments(_ws.appointments, _tab);
    if (items.isEmpty) {
      return [
        FrostedGlassCard(
          padding: const EdgeInsets.all(20),
          child: Text(
            switch (_tab) {
              DoctorAppointmentTab.requested => 'Belum ada permintaan baru. Permintaan pasien akan muncul di sini.',
              DoctorAppointmentTab.confirmed => 'Belum ada janji terkonfirmasi. Terima permintaan di tab Menunggu.',
              DoctorAppointmentTab.history => 'Riwayat konsultasi akan tampil di sini setelah ada yang selesai.',
            },
            textAlign: TextAlign.center,
            style: AppTypography.bodySmall,
          ),
        ),
      ];
    }
    return [
      for (final appt in items)
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: DoctorAppointmentCard(
            appointment: appt,
            onAct: (action) => unawaited(_act(appt, action)),
            onEditNote: () => _editNote(appt),
            onOpenVideo: () => unawaited(_openVideo(appt)),
          ),
        ),
    ];
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _ws,
      builder: (context, _) {
        final me = _ws.me;
        final isDoctor = me?.isDoctor == true;
        return DoctorWorkspaceScaffold(
          title: 'Permintaan konsultasi',
          onRefresh: _ws.load,
          actions: [
            if (isDoctor)
              IconButton(
                tooltip: 'Muat ulang janji',
                onPressed: _ws.loading ? null : _ws.load,
                icon: const Icon(Icons.refresh_rounded),
              ),
          ],
          children: [
            if (_ws.error != null)
              FrostedGlassCard(
                padding: const EdgeInsets.all(14),
                child: Text(
                  _ws.error!,
                  style: AppTypography.bodySmall.copyWith(
                    color: AppColors.triageRed,
                  ),
                ),
              )
            else if (_ws.loading && me == null)
              const Padding(
                padding: EdgeInsets.all(32),
                child: ContentSkeleton(count: 2),
              )
            else if (me != null && !isDoctor)
              const DoctorOnlyNotice()
            else ...[
              Text(
                'Tinjau permintaan pasien sebelum jadwal dimulai.',
                style: AppTypography.caption,
              ),
              const SizedBox(height: 12),
              DoctorAppointmentTabBar(
                appointments: _ws.appointments,
                selected: _tab,
                onSelect: (tab) => setState(() => _tab = tab),
              ),
              const SizedBox(height: 14),
              ..._cards(),
            ],
          ],
        );
      },
    );
  }
}
