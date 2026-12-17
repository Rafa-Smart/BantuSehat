import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/schedule_calendar.dart';
import 'schedule_calendar.dart';
import 'slot_day_list.dart';
import 'slot_kind_chip.dart';

/// Isi sheet pemesanan: kalender jadwal dokter. Pasien hanya bisa memilih hari
/// yang punya slot kosong, lalu jam, lalu mengirim permintaan dengan keluhan singkat.
class BookingCalendarSheet extends StatefulWidget {
  static const _nearestCount = 3;

  final CommunityMemberEntity doctor;
  final List<DoctorSlotEntity> slots;
  final void Function(DoctorSlotEntity slot, String note) onBook;

  /// Waktu sekarang; bisa disuntik untuk pengujian.
  final DateTime? now;

  const BookingCalendarSheet({
    super.key,
    required this.doctor,
    required this.slots,
    required this.onBook,
    this.now,
  });

  @override
  State<BookingCalendarSheet> createState() => _BookingCalendarSheetState();
}

class _BookingCalendarSheetState extends State<BookingCalendarSheet> {
  late final DateTime _now = widget.now ?? DateTime.now();
  late final List<DoctorSlotEntity> _open = nextAvailableSlots(
    widget.slots,
    _now,
    widget.slots.length,
  );
  late final Map<String, List<DoctorSlotEntity>> _byDay = groupSlotsByDay(
    _open,
  );
  late String? _selectedDay = _open.isEmpty
      ? null
      : dayKey(slotStart(_open.first));
  final _note = TextEditingController();
  DoctorSlotEntity? _selectedSlot;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  void _selectDay(String day) => setState(() {
    _selectedDay = day;
    _selectedSlot = null;
  });

  void _selectSlot(DoctorSlotEntity slot) => setState(() {
    _selectedDay = dayKey(slotStart(slot));
    _selectedSlot = slot;
  });

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(widget.doctor.displayName, style: AppTypography.titleLarge),
          if (widget.doctor.specialty?.isNotEmpty ?? false)
            Text(widget.doctor.specialty!, style: AppTypography.bodySmall),
          const SizedBox(height: 12),
          if (_open.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 16),
              child: Text('Belum ada jadwal tersedia.'),
            )
          else ...[
            _NearestChips(
              slots: _open.take(BookingCalendarSheet._nearestCount).toList(),
              now: _now,
              selected: _selectedSlot,
              onSelect: _selectSlot,
            ),
            const SizedBox(height: 12),
            ScheduleCalendar(
              mode: CalendarMode.patient,
              marks: buildSlotMarks(_open),
              selectedDay: _selectedDay,
              onSelectDay: _selectDay,
              initialDay: _selectedDay,
              now: _now,
            ),
            if (_selectedDay != null) ..._dayDetail(_selectedDay!),
          ],
        ],
      ),
    );
  }

  List<Widget> _dayDetail(String day) {
    final slots = _byDay[day] ?? const <DoctorSlotEntity>[];
    final groups = groupSlotsByPeriod(slots);
    final selected = _selectedSlot;
    return [
      DayHeading(dayKeyValue: day, count: slots.length),
      for (final period in DayPart.values)
        if (groups[period]!.isNotEmpty) ...[
          Padding(
            padding: const EdgeInsets.only(top: 8, bottom: 4),
            child: Text(period.label, style: AppTypography.caption),
          ),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final slot in groups[period]!)
                ChoiceChip(
                  key: ValueKey('slot-${slot.id}'),
                  label: Text(formatSlotTime(slot)),
                  selected: selected?.id == slot.id,
                  onSelected: (_) => _selectSlot(slot),
                ),
            ],
          ),
        ],
      if (selected != null) ..._confirmation(selected),
    ];
  }

  List<Widget> _confirmation(DoctorSlotEntity slot) => [
    const SizedBox(height: 16),
    Text('Ringkasan permintaan', style: AppTypography.titleMedium),
    const SizedBox(height: 6),
    Text(formatDayHeading(dayKey(slotStart(slot)))),
    Text(
      '${formatSlotTime(slot)} · ${slotDurationMinutes(slot)} menit',
      style: AppTypography.bodySmall,
    ),
    const SizedBox(height: 4),
    SlotKindChip(slot: slot),
    const SizedBox(height: 8),
    TextField(
      controller: _note,
      maxLength: 500,
      maxLines: 3,
      decoration: const InputDecoration(
        hintText: 'Tulis keluhan singkat untuk dokter (opsional)...',
      ),
    ),
    SizedBox(
      width: double.infinity,
      child: FilledButton(
        onPressed: () => widget.onBook(slot, _note.text.trim()),
        child: const Text('Kirim permintaan'),
      ),
    ),
  ];
}

class _NearestChips extends StatelessWidget {
  final List<DoctorSlotEntity> slots;
  final DateTime now;
  final DoctorSlotEntity? selected;
  final ValueChanged<DoctorSlotEntity> onSelect;

  const _NearestChips({
    required this.slots,
    required this.now,
    required this.selected,
    required this.onSelect,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Terdekat',
          style: AppTypography.caption.copyWith(color: AppColors.textSubtle),
        ),
        const SizedBox(height: 4),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final slot in slots)
              ActionChip(
                label: Text(formatNextSlot(slot.startsAt, now)),
                backgroundColor: selected?.id == slot.id
                    ? AppColors.navy900
                    : null,
                labelStyle: selected?.id == slot.id
                    ? const TextStyle(color: Colors.white)
                    : null,
                onPressed: () => onSelect(slot),
              ),
          ],
        ),
      ],
    );
  }
}
