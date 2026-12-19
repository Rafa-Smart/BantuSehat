import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../core/widgets/loading/app_skeleton.dart';
import '../../../domain/entities/community_entities.dart';
import '../../controllers/doctor_workspace_controller.dart';
import '../../state/healty_app_state.dart';
import '../../widgets/doctor/doctor_appointment_card.dart';
import '../../widgets/doctor/doctor_only_notice.dart';
import '../../widgets/doctor/doctor_workspace_scaffold.dart';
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

  Future<void> _editNote(AppointmentEntity appt) async {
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
    await _run(() => _ws.saveNote(appt.id, note));
  }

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
              if (_ws.appointments.isEmpty)
                FrostedGlassCard(
                  padding: const EdgeInsets.all(16),
                  child: Text(
                    'Belum ada permintaan konsultasi dari pasien.',
                    style: AppTypography.bodySmall,
                  ),
                )
              else
                for (final appt in _ws.appointments)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: DoctorAppointmentCard(
                      appointment: appt,
                      onAct: (action) => _run(() => _ws.act(appt.id, action)),
                      onEditNote: () => _editNote(appt),
                      onOpenVideo: () => unawaited(_openVideo(appt)),
                    ),
                  ),
            ],
          ],
        );
      },
    );
  }
}
