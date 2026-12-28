import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/schedule_calendar.dart';
import 'slot_day_list.dart';

/// Satu pil jam (mis. "09:00–09:20"); terpilih = navy penuh.
class SlotTimePill extends StatelessWidget {
  const SlotTimePill({
    super.key,
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: selected,
    label: label,
    child: ExcludeSemantics(
      child: Material(
        color: selected ? AppColors.navy800 : AppColors.surfacePure,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(
            color: selected ? AppColors.navy800 : AppColors.sky200,
          ),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: onTap,
          child: SizedBox(
            height: 44,
            child: Center(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                  child: Text(
                    label,
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w800,
                      color: selected ? Colors.white : AppColors.navy800,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

/// Jam pada satu hari, dikelompokkan per bagian hari (pagi/siang/sore/malam),
/// tiga pil sama lebar per baris.
class SlotPeriodGrid extends StatelessWidget {
  const SlotPeriodGrid({
    super.key,
    required this.slots,
    required this.selected,
    required this.onSelect,
  });

  final List<DoctorSlotEntity> slots;
  final DoctorSlotEntity? selected;
  final ValueChanged<DoctorSlotEntity> onSelect;

  @override
  Widget build(BuildContext context) {
    final groups = groupSlotsByPeriod(slots);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final period in DayPart.values)
          if (groups[period]!.isNotEmpty) ...[
            Padding(
              padding: const EdgeInsets.only(top: 10, bottom: 6),
              child: Text(
                period.label,
                style: AppTypography.caption.copyWith(
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
            LayoutBuilder(
              builder: (context, box) {
                final width = (box.maxWidth - 16) / 3;
                return Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (final slot in groups[period]!)
                      SizedBox(
                        width: width,
                        child: SlotTimePill(
                          key: ValueKey('slot-${slot.id}'),
                          label: formatSlotTime(slot),
                          selected: selected?.id == slot.id,
                          onTap: () => onSelect(slot),
                        ),
                      ),
                  ],
                );
              },
            ),
          ],
      ],
    );
  }
}

/// Jadwal terdekat sebagai deretan pil yang bisa digeser kiri-kanan.
class NearestSlotChips extends StatelessWidget {
  const NearestSlotChips({
    super.key,
    required this.slots,
    required this.now,
    required this.selected,
    required this.onSelect,
  });

  final List<DoctorSlotEntity> slots;
  final DateTime now;
  final DoctorSlotEntity? selected;
  final ValueChanged<DoctorSlotEntity> onSelect;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        'Terdekat',
        style: AppTypography.caption.copyWith(fontWeight: FontWeight.w800),
      ),
      const SizedBox(height: 6),
      SizedBox(
        height: 44,
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          itemCount: slots.length,
          separatorBuilder: (_, _) => const SizedBox(width: 8),
          itemBuilder: (_, index) => IntrinsicWidth(
            child: SlotTimePill(
              label: formatNextSlot(slots[index].startsAt, now),
              selected: selected?.id == slots[index].id,
              onTap: () => onSelect(slots[index]),
            ),
          ),
        ),
      ),
    ],
  );
}
