import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../core/widgets/loading/app_skeleton.dart';
import '../../../core/di/service_locator.dart';
import '../../../domain/entities/community_entities.dart';
import '../../controllers/doctor_workspace_controller.dart';
import '../../state/healty_app_state.dart';
import '../../widgets/consultation/consultation_note_sheet.dart';
import '../../widgets/doctor/doctor_only_notice.dart';
import '../../widgets/doctor/doctor_workspace_scaffold.dart';

/// Menu "Catatan pasien": catatan klinis per konsultasi dan pilihan mengirimnya ke pasien.
class DoctorNotesScreen extends StatefulWidget {
  final HealtyAppState appState;

  const DoctorNotesScreen({super.key, required this.appState});

  @override
  State<DoctorNotesScreen> createState() => _DoctorNotesScreenState();
}

class _DoctorNotesScreenState extends State<DoctorNotesScreen> {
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

  Future<void> _edit(AppointmentEntity appt) => showConsultationNoteSheet(
    context,
    appointment: appt,
    soapLoader: ServiceLocator.soapSharingRepository(
      auth: widget.appState.authRepository!,
    ).consultationHistory,
    onSave: (note, share) async {
      try {
        await _ws.saveNote(appt.id, note, share: share);
        if (mounted) {
          showDoctorNotice(
            context,
            share
                ? 'Catatan tersimpan dan dikirim ke pasien.'
                : 'Catatan tersimpan (tidak dikirim ke pasien).',
          );
        }
      } catch (e) {
        if (mounted) {
          showDoctorNotice(
            context,
            e.toString().replaceFirst('Exception: ', ''),
          );
        }
        rethrow;
      }
    },
  );

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _ws,
      builder: (context, _) {
        final me = _ws.me;
        final isDoctor = me?.isDoctor == true;
        final items = _ws.appointments
            .where((a) => a.status == 'confirmed' || a.status == 'completed')
            .toList(growable: false);
        return DoctorWorkspaceScaffold(
          title: 'Catatan pasien',
          onRefresh: _ws.load,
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
                'Tulis catatan klinis per konsultasi, lalu pilih apakah dikirim ke pasien.',
                style: AppTypography.caption,
              ),
              const SizedBox(height: 12),
              if (items.isEmpty)
                FrostedGlassCard(
                  padding: const EdgeInsets.all(16),
                  child: Text(
                    'Belum ada konsultasi terkonfirmasi atau selesai.',
                    style: AppTypography.bodySmall,
                  ),
                )
              else
                for (final appt in items)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: _NoteCard(
                      appointment: appt,
                      onEdit: () => _edit(appt),
                    ),
                  ),
            ],
          ],
        );
      },
    );
  }
}

class _NoteCard extends StatelessWidget {
  final AppointmentEntity appointment;
  final VoidCallback onEdit;

  const _NoteCard({required this.appointment, required this.onEdit});

  @override
  Widget build(BuildContext context) {
    final appt = appointment;
    final hasNote = appt.doctorNote.isNotEmpty;
    return FrostedGlassCard(
      padding: const EdgeInsets.all(16),
      child: InkWell(
        onTap: onEdit,
        borderRadius: BorderRadius.circular(12),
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
                const Icon(Icons.edit_note_rounded, color: AppColors.navy800),
              ],
            ),
            if ((appt.slot?.startsAt ?? '').isNotEmpty)
              Text(
                formatRelativeTimeId(appt.slot!.startsAt),
                style: AppTypography.caption,
              ),
            const SizedBox(height: 8),
            Text(
              hasNote
                  ? appt.doctorNote
                  : 'Belum ada catatan. Ketuk untuk menulis.',
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: AppTypography.bodySmall,
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 6,
              children: [
                _Chip(hasNote ? 'Ada catatan' : 'Belum dicatat'),
                if (appt.doctorNoteShared) const _Chip('Dikirim ke pasien'),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _Chip extends StatelessWidget {
  final String label;
  const _Chip(this.label);

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
    decoration: BoxDecoration(
      color: AppColors.sky100,
      borderRadius: BorderRadius.circular(999),
    ),
    child: Text(
      label,
      style: const TextStyle(
        fontSize: 11,
        fontWeight: FontWeight.w700,
        color: AppColors.navy800,
      ),
    ),
  );
}
