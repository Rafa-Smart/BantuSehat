import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/consultation_timing.dart';
import '../../controllers/doctor_workspace_controller.dart';

const _months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];
const _weekdays = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
];

String _clock(DateTime t) =>
    '${t.hour.toString().padLeft(2, '0')}.${t.minute.toString().padLeft(2, '0')}';

({Color bg, Color fg}) _statusColors(String status) => switch (status) {
  'requested' => (bg: const Color(0xFFFEF3C7), fg: const Color(0xFF78350F)),
  'confirmed' => (bg: const Color(0xFFE0F2FE), fg: const Color(0xFF0C4A6E)),
  'completed' => (bg: const Color(0xFFD1FAE5), fg: const Color(0xFF065F46)),
  'declined' => (bg: const Color(0xFFFFE4E6), fg: const Color(0xFF9F1239)),
  _ => (bg: const Color(0xFFE2E8F0), fg: const Color(0xFF334155)),
};

/// Kartu satu janji: tanggal di kiri, pasien dan keluhan di tengah, tindakan di bawah.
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
    final start = appt.slot == null
        ? null
        : DateTime.tryParse(appt.slot!.startsAt)?.toLocal();
    final end = appt.slot == null
        ? null
        : DateTime.tryParse(appt.slot!.endsAt)?.toLocal();
    final actions = _actions(timing);
    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.sky100),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.all(14),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (start != null) _DateBlock(start),
                if (start != null) const SizedBox(width: 12),
                Expanded(child: _details(appt, start, end)),
              ],
            ),
          ),
          if (actions.isNotEmpty)
            Container(
              color: const Color(0xFFF8FAFC),
              padding: const EdgeInsets.fromLTRB(14, 10, 14, 10),
              child: Wrap(spacing: 8, runSpacing: 8, children: actions),
            ),
          Padding(
            padding: const EdgeInsets.fromLTRB(8, 2, 8, 2),
            child: Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                onPressed: onEditNote,
                icon: const Icon(Icons.edit_note_rounded, size: 18),
                label: const Text('Catatan klinis'),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _details(AppointmentEntity appt, DateTime? start, DateTime? end) {
    final colors = _statusColors(appt.status);
    final inPerson = appt.slot?.isInPerson == true;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Text(
                appt.patientName ?? 'Pasien BantuSehat',
                style: AppTypography.titleMedium.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            const SizedBox(width: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
              decoration: BoxDecoration(
                color: colors.bg,
                borderRadius: BorderRadius.circular(99),
              ),
              child: Text(
                formatAppointmentStatusId(appt.status),
                style: AppTypography.caption.copyWith(
                  fontWeight: FontWeight.w700,
                  color: colors.fg,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 4),
        if (start != null)
          Wrap(
            spacing: 8,
            runSpacing: 4,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(
                _weekdays[start.weekday - 1],
                style: AppTypography.bodySmall.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              Text(
                end == null ? _clock(start) : '${_clock(start)}–${_clock(end)}',
                style: AppTypography.bodySmall,
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                decoration: BoxDecoration(
                  color: inPerson ? const Color(0xFFFFFBEB) : AppColors.sky100,
                  borderRadius: BorderRadius.circular(99),
                ),
                child: Text(
                  inPerson ? 'Tatap muka' : 'Video call',
                  style: AppTypography.caption.copyWith(
                    fontWeight: FontWeight.w700,
                    color: inPerson
                        ? const Color(0xFF92400E)
                        : AppColors.sky600,
                  ),
                ),
              ),
            ],
          ),
        if (inPerson && (appt.slot?.location ?? '').isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Text(
              'Lokasi: ${appt.slot!.location}',
              style: AppTypography.caption,
            ),
          ),
        if (appt.note.isNotEmpty)
          Container(
            width: double.infinity,
            margin: const EdgeInsets.only(top: 10),
            padding: const EdgeInsets.fromLTRB(10, 8, 10, 8),
            decoration: const BoxDecoration(
              color: Color(0xFFF1F8FB),
              border: Border(
                left: BorderSide(color: AppColors.sky500, width: 3),
              ),
              borderRadius: BorderRadius.horizontal(right: Radius.circular(10)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Keluhan pasien',
                  style: AppTypography.caption.copyWith(
                    fontWeight: FontWeight.w700,
                    color: AppColors.navy900,
                  ),
                ),
                Text(appt.note, style: AppTypography.bodySmall),
              ],
            ),
          ),
      ],
    );
  }

  List<Widget> _actions(AppointmentTiming timing) {
    final appt = appointment;
    if (appt.status == 'requested') {
      return [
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
            style: AppTypography.caption.copyWith(color: AppColors.triageRed),
          ),
      ];
    }
    if (appt.status != 'confirmed') return const [];
    return [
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
          child: const Text('Tandai selesai'),
        ),
    ];
  }
}

class _DateBlock extends StatelessWidget {
  final DateTime date;

  const _DateBlock(this.date);

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: Container(
        width: 54,
        height: 62,
        decoration: BoxDecoration(
          color: AppColors.navy900,
          borderRadius: BorderRadius.circular(16),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(
              '${date.day}',
              style: AppTypography.titleLarge.copyWith(
                color: Colors.white,
                fontWeight: FontWeight.w800,
              ),
            ),
            Text(
              _months[date.month - 1].toUpperCase(),
              style: AppTypography.caption.copyWith(
                color: AppColors.sky100,
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
