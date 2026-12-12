import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/schedule_calendar.dart';
import 'slot_kind_chip.dart';

String formatSlotTime(DoctorSlotEntity slot) {
  String hm(DateTime t) =>
      '${t.hour.toString().padLeft(2, '0')}.${t.minute.toString().padLeft(2, '0')}';
  final start = slotStart(slot);
  final end = DateTime.tryParse(slot.endsAt)?.toLocal() ?? start;
  return '${hm(start)}–${hm(end)}';
}

/// Daftar jadwal pada satu hari terpilih; [trailing] membangun aksi per jadwal
/// (dokter: tutup, pasien: pesan) dan [subtitle] keterangan tambahan.
class SlotDayList extends StatelessWidget {
  final List<DoctorSlotEntity> slots;
  final Widget? Function(DoctorSlotEntity slot) trailing;
  final String? Function(DoctorSlotEntity slot)? subtitle;
  final String emptyText;

  const SlotDayList({
    super.key,
    required this.slots,
    required this.trailing,
    this.subtitle,
    this.emptyText = 'Belum ada jadwal di tanggal ini.',
  });

  @override
  Widget build(BuildContext context) {
    if (slots.isEmpty) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 12),
        child: Text(emptyText, style: AppTypography.bodySmall),
      );
    }
    return Column(
      children: [
        for (final slot in slots)
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(
              formatSlotTime(slot),
              style: AppTypography.titleMedium,
            ),
            subtitle: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SlotKindChip(slot: slot),
                if (subtitle?.call(slot) case final text?)
                  Text(text, style: AppTypography.caption),
              ],
            ),
            trailing: trailing(slot),
          ),
      ],
    );
  }
}
