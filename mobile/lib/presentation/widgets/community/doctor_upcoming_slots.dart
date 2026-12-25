import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/schedule_calendar.dart';
import 'slot_day_list.dart';

const _maxShown = 12;

/// Ringkasan jadwal mendatang di bawah kalender: hasil pembuatan jadwal langsung terlihat.
class DoctorUpcomingSlots extends StatelessWidget {
  final List<DoctorSlotEntity> slots;
  final String Function(DoctorSlotEntity slot) bookingText;
  final ValueChanged<String> onSelectDay;

  const DoctorUpcomingSlots({
    super.key,
    required this.slots,
    required this.bookingText,
    required this.onSelectDay,
  });

  @override
  Widget build(BuildContext context) {
    final shown = slots.take(_maxShown).toList(growable: false);
    return FrostedGlassCard(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Jadwal mendatang', style: AppTypography.titleLarge),
          const SizedBox(height: 4),
          Text(
            '${slots.length} jadwal terbuka. Ketuk untuk mengelola.',
            style: AppTypography.caption,
          ),
          if (shown.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 12),
              child: Text(
                'Belum ada jadwal. Pilih tanggal di kalender untuk menambah.',
                style: AppTypography.bodySmall,
              ),
            )
          else
            for (final slot in shown)
              ListTile(
                contentPadding: EdgeInsets.zero,
                onTap: () => onSelectDay(dayKey(slotStart(slot))),
                title: Text(
                  '${formatDayHeading(dayKey(slotStart(slot)))} · ${formatSlotTime(slot)}',
                  style: AppTypography.titleMedium,
                ),
                subtitle: Text(
                  '${slotKindLabel(slot.kind)} · ${bookingText(slot)}',
                  style: AppTypography.caption,
                ),
                trailing: const Icon(Icons.chevron_right_rounded),
              ),
          if (slots.length > _maxShown)
            Text(
              '+${slots.length - _maxShown} jadwal lainnya di kalender.',
              style: AppTypography.caption,
            ),
        ],
      ),
    );
  }
}
