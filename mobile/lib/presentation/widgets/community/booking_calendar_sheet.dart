import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/schedule_calendar.dart';
import 'booking_bottom_bar.dart';
import 'community_avatar.dart';
import 'schedule_calendar.dart';
import 'slot_kind_chip.dart';
import 'slot_time_pills.dart';

/// Isi sheet pemesanan: kalender jadwal dokter. Pasien hanya bisa memilih hari
/// yang punya slot kosong, lalu jam, lalu mengirim permintaan dengan keluhan singkat.
/// Tombol kirim berada di bilah tetap di dasar sheet.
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
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Flexible(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _DoctorHeader(doctor: widget.doctor),
              const SizedBox(height: 14),
              if (_open.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Text('Belum ada jadwal tersedia.'),
                )
              else ...[
                NearestSlotChips(
                  slots: _open
                      .take(BookingCalendarSheet._nearestCount)
                      .toList(),
                  now: _now,
                  selected: _selectedSlot,
                  onSelect: _selectSlot,
                ),
                const SizedBox(height: 14),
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
        ),
      ),
      if (_open.isNotEmpty)
        BookingBottomBar(
          slot: _selectedSlot,
          onSubmit: () => widget.onBook(_selectedSlot!, _note.text.trim()),
        ),
    ],
  );

  List<Widget> _dayDetail(String day) {
    final slots = _byDay[day] ?? const <DoctorSlotEntity>[];
    final selected = _selectedSlot;
    return [
      const SizedBox(height: 8),
      DayHeading(dayKeyValue: day, count: slots.length),
      SlotPeriodGrid(slots: slots, selected: selected, onSelect: _selectSlot),
      if (selected != null) ...[
        const SizedBox(height: 14),
        SlotKindChip(slot: selected),
        const SizedBox(height: 8),
        TextField(
          controller: _note,
          maxLength: 500,
          maxLines: 3,
          decoration: const InputDecoration(
            hintText: 'Tulis keluhan singkat untuk dokter (opsional)...',
          ),
        ),
      ],
    ];
  }
}

class _DoctorHeader extends StatelessWidget {
  const _DoctorHeader({required this.doctor});

  final CommunityMemberEntity doctor;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      CommunityAvatar(
        name: doctor.displayName,
        avatarUrl: doctor.avatarUrl,
        size: 52,
        background: const Color(0xFFEAF5FA),
        foreground: const Color(0xFF082838),
      ),
      const SizedBox(width: 12),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(doctor.displayName, style: AppTypography.titleLarge),
            if (doctor.specialty?.isNotEmpty ?? false)
              Text(doctor.specialty!, style: AppTypography.bodySmall),
          ],
        ),
      ),
    ],
  );
}
