import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/consultation_timing.dart';
import '../../controllers/doctor_workspace_controller.dart';

/// Kartu satu janji pasien di menu Permintaan: terima/tolak, masuk video, selesaikan, dan catatan.
class DoctorAppointmentCard extends StatelessWidget {
  final AppointmentEntity appointment;
  final void Function(String action) onAct;
  final VoidCallback onEditNote;
  final VoidCallback onOpenVideo;

  const DoctorAppointmentCard({
    super.key,
    required this.appointment,
    required this.onAct,
    required this.onEditNote,
    required this.onOpenVideo,
  });

  @override
  Widget build(BuildContext context) {
    final appt = appointment;
    final timing = appointmentTimingOf(appt);
    return FrostedGlassCard(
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
            Text('Keluhan: ${appt.note}', style: AppTypography.bodySmall),
          ],
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              if (appt.status == 'requested') ...[
                FilledButton(
                  onPressed: timing.state == AppointmentTimeState.upcoming
                      ? () => onAct('confirm')
                      : null,
                  child: const Text('Terima'),
                ),
                OutlinedButton(
                  onPressed: () => onAct('decline'),
                  child: const Text('Tolak'),
                ),
                if (timing.state != AppointmentTimeState.upcoming)
                  Text(
                    'Batas konfirmasi (5 menit sebelum mulai) sudah lewat.',
                    style: AppTypography.caption.copyWith(
                      color: AppColors.triageRed,
                    ),
                  ),
              ],
              if (appt.status == 'confirmed') ...[
                if (appt.slot?.isInPerson == false &&
                    timing.state != AppointmentTimeState.ended)
                  FilledButton.icon(
                    onPressed: onOpenVideo,
                    icon: const Icon(Icons.video_call_rounded, size: 16),
                    label: Text(
                      timing.state == AppointmentTimeState.upcoming
                          ? 'Buka ruang tunggu'
                          : 'Masuk video',
                    ),
                  ),
                if (canCompleteAppointment(appt))
                  OutlinedButton(
                    onPressed: () => onAct('complete'),
                    child: const Text('Selesaikan'),
                  ),
              ],
              OutlinedButton.icon(
                onPressed: onEditNote,
                icon: const Icon(Icons.edit_note_rounded, size: 16),
                label: const Text('Catatan'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
