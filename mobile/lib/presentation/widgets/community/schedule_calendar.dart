import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/services/schedule_calendar.dart';

Color _toneColor(CalendarTone tone) => switch (tone) {
  CalendarTone.open => AppColors.sky500,
  CalendarTone.pending => AppColors.amber600,
  CalendarTone.confirmed => AppColors.teal700,
};

/// Kalender bulanan; hari yang punya jadwal diberi titik berwarna, ketuk untuk memilih.
class ScheduleCalendar extends StatefulWidget {
  final Map<String, CalendarMark> marks;
  final String? selectedDay;
  final ValueChanged<String> onSelectDay;

  const ScheduleCalendar({
    super.key,
    required this.marks,
    required this.selectedDay,
    required this.onSelectDay,
  });

  @override
  State<ScheduleCalendar> createState() => _ScheduleCalendarState();
}

class _ScheduleCalendarState extends State<ScheduleCalendar> {
  late final String _todayKey = dayKey(DateTime.now());
  late DateTime _cursor = DateTime(DateTime.now().year, DateTime.now().month);

  void _shift(int delta) =>
      setState(() => _cursor = DateTime(_cursor.year, _cursor.month + delta));

  @override
  Widget build(BuildContext context) {
    final cells = buildMonthGrid(_cursor.year, _cursor.month);
    return Column(
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            IconButton(
              tooltip: 'Bulan sebelumnya',
              onPressed: () => _shift(-1),
              icon: const Icon(Icons.chevron_left_rounded),
            ),
            Text(
              '${monthNames[_cursor.month - 1]} ${_cursor.year}',
              style: AppTypography.titleMedium,
            ),
            IconButton(
              tooltip: 'Bulan berikutnya',
              onPressed: () => _shift(1),
              icon: const Icon(Icons.chevron_right_rounded),
            ),
          ],
        ),
        Row(
          children: [
            for (final label in weekdayLabels)
              Expanded(
                child: Center(
                  child: Text(label, style: AppTypography.caption),
                ),
              ),
          ],
        ),
        const SizedBox(height: 4),
        GridView.count(
          crossAxisCount: 7,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          children: [
            for (final cell in cells)
              _DayCell(
                cell: cell,
                mark: widget.marks[cell.key],
                selected: widget.selectedDay == cell.key,
                today: cell.key == _todayKey,
                past: cell.key.compareTo(_todayKey) < 0,
                onTap: () => widget.onSelectDay(cell.key),
              ),
          ],
        ),
      ],
    );
  }
}

class _DayCell extends StatelessWidget {
  final CalendarCell cell;
  final CalendarMark? mark;
  final bool selected;
  final bool today;
  final bool past;
  final VoidCallback onTap;

  const _DayCell({
    required this.cell,
    required this.mark,
    required this.selected,
    required this.today,
    required this.past,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final base = selected
        ? Colors.white
        : cell.inMonth
        ? AppColors.textMain
        : AppColors.textSubtle.withValues(alpha: 0.4);
    final textColor = past && !selected ? base.withValues(alpha: 0.5) : base;
    return Semantics(
      button: true,
      selected: selected,
      label: '${cell.key}${mark == null ? '' : ', ${mark!.count} jadwal'}',
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onTap,
        child: Container(
          margin: const EdgeInsets.all(2),
          decoration: BoxDecoration(
            color: selected ? AppColors.navy900 : null,
            borderRadius: BorderRadius.circular(12),
            border: today && !selected
                ? Border.all(color: AppColors.sky500, width: 2)
                : null,
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text(
                '${cell.day}',
                style: AppTypography.bodyMedium.copyWith(color: textColor),
              ),
              if (mark != null)
                Container(
                  width: 6,
                  height: 6,
                  margin: const EdgeInsets.only(top: 2),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: selected ? Colors.white : _toneColor(mark!.tone),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Keterangan warna titik pada kalender.
class CalendarLegend extends StatelessWidget {
  final List<CalendarTone> tones;

  const CalendarLegend({super.key, required this.tones});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Wrap(
        spacing: 14,
        runSpacing: 4,
        children: [
          for (final tone in tones)
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: _toneColor(tone),
                  ),
                ),
                const SizedBox(width: 6),
                Text(calendarToneLabels[tone]!, style: AppTypography.caption),
              ],
            ),
        ],
      ),
    );
  }
}

/// Judul detail hari beserta jumlah jadwal.
class DayHeading extends StatelessWidget {
  final String dayKeyValue;
  final int count;

  const DayHeading({super.key, required this.dayKeyValue, required this.count});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            formatDayHeading(dayKeyValue),
            style: AppTypography.titleMedium,
          ),
          Text('$count jadwal', style: AppTypography.caption),
        ],
      ),
    );
  }
}
