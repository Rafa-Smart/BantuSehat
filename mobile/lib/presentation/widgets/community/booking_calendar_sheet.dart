import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import '../../../domain/services/schedule_calendar.dart';
import 'schedule_calendar.dart';
import 'slot_day_list.dart';

/// Isi sheet pemesanan: kalender jadwal dokter. Pasien hanya melihat jadwal
/// yang masih kosong; detail pemesanan orang lain tidak pernah dikirim server.
class BookingCalendarSheet extends StatefulWidget {
  final CommunityMemberEntity doctor;
  final List<DoctorSlotEntity> slots;
  final ValueChanged<DoctorSlotEntity> onBook;

  const BookingCalendarSheet({
    super.key,
    required this.doctor,
    required this.slots,
    required this.onBook,
  });

  @override
  State<BookingCalendarSheet> createState() => _BookingCalendarSheetState();
}

class _BookingCalendarSheetState extends State<BookingCalendarSheet> {
  String? _selectedDay;

  @override
  Widget build(BuildContext context) {
    final byDay = groupSlotsByDay(widget.slots);
    return SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(widget.doctor.displayName, style: AppTypography.titleLarge),
          if (widget.doctor.specialty?.isNotEmpty ?? false)
            Text(widget.doctor.specialty!, style: AppTypography.bodySmall),
          const SizedBox(height: 12),
          if (widget.slots.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 16),
              child: Text('Belum ada jadwal tersedia saat ini.'),
            )
          else ...[
            ScheduleCalendar(
              marks: buildSlotMarks(widget.slots),
              selectedDay: _selectedDay,
              onSelectDay: (day) => setState(() => _selectedDay = day),
            ),
            const CalendarLegend(tones: [CalendarTone.open]),
            if (_selectedDay != null) ...[
              DayHeading(
                dayKeyValue: _selectedDay!,
                count: byDay[_selectedDay]?.length ?? 0,
              ),
              SlotDayList(
                slots: byDay[_selectedDay] ?? const [],
                emptyText: 'Tidak ada jadwal tersedia di tanggal ini.',
                trailing: (slot) => FilledButton(
                  onPressed: () => widget.onBook(slot),
                  child: const Text('Pesan'),
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }
}
