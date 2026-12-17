import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/services/schedule_calendar.dart';

/// Label slot terdekat dokter pada direktori ("Terdekat: Besok 09:00").
class DoctorNextSlotBadge extends StatelessWidget {
  final String? nextSlotAt;
  final DateTime? now;

  const DoctorNextSlotBadge({super.key, required this.nextSlotAt, this.now});

  @override
  Widget build(BuildContext context) {
    final next = nextSlotAt;
    final hasSlot = next != null && next.isNotEmpty;
    return Text(
      hasSlot
          ? 'Terdekat: ${formatNextSlot(next, now ?? DateTime.now())}'
          : 'Belum ada jadwal',
      style: AppTypography.caption.copyWith(
        color: hasSlot ? AppColors.teal700 : AppColors.textSubtle,
        fontWeight: FontWeight.w700,
      ),
    );
  }
}
