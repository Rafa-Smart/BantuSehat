import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/schedule_calendar.dart';

/// Jenis jadwal (video / tatap muka) beserta lokasi bila tatap muka.
class SlotKindChip extends StatelessWidget {
  final DoctorSlotEntity slot;

  const SlotKindChip({super.key, required this.slot});

  @override
  Widget build(BuildContext context) {
    final color = slot.isInPerson ? AppColors.amber600 : AppColors.sky600;
    return Wrap(
      spacing: 6,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        Icon(
          slot.isInPerson ? Icons.place_outlined : Icons.videocam_outlined,
          size: 16,
          color: color,
        ),
        Text(
          slotKindLabel(slot.kind),
          style: AppTypography.caption.copyWith(
            color: color,
            fontWeight: FontWeight.w700,
          ),
        ),
        if (slot.isInPerson && slot.location.isNotEmpty)
          Text(slot.location, style: AppTypography.caption),
      ],
    );
  }
}
