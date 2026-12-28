import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/services/schedule_calendar.dart';

Color _toneColor(CalendarTone tone) => switch (tone) {
  CalendarTone.open => AppColors.sky500,
  CalendarTone.pending => AppColors.amber600,
  CalendarTone.confirmed => AppColors.teal700,
};

/// Kalender bulanan dengan sel besar. Pasien hanya bisa memilih hari berjadwal;
/// dokter bisa memilih hari ini dan seterusnya (lihat [isDayDisabled]).
class ScheduleCalendar extends StatefulWidget {
  final Map<String, CalendarMark> marks;
  final String? selectedDay;
  final ValueChanged<String> onSelectDay;
  final CalendarMode mode;

  /// Hari yang bulannya ditampilkan pertama kali; bawaan: bulan berjalan.
  final String? initialDay;

  /// Waktu sekarang; bisa disuntik untuk pengujian.
  final DateTime? now;

  const ScheduleCalendar({
    super.key,
    required this.marks,
    required this.selectedDay,
    required this.onSelectDay,
    required this.mode,
    this.initialDay,
    this.now,
  });

  @override
  State<ScheduleCalendar> createState() => _ScheduleCalendarState();
}

class _ScheduleCalendarState extends State<ScheduleCalendar> {
  late final DateTime _today = widget.now ?? DateTime.now();
  late final String _todayKey = dayKey(_today);
  late DateTime _cursor = _monthOf(
    widget.initialDay == null ? _today : DateTime.parse(widget.initialDay!),
  );

  static DateTime _monthOf(DateTime date) => DateTime(date.year, date.month);

  bool get _canGoBack => _cursor.isAfter(_monthOf(_today));

  void _shift(int delta) =>
      setState(() => _cursor = DateTime(_cursor.year, _cursor.month + delta));

  void _goToToday() {
    setState(() => _cursor = _monthOf(_today));
    if (!isDayDisabled(_todayKey, _todayKey, widget.marks, widget.mode)) {
      widget.onSelectDay(_todayKey);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cells = buildMonthGrid(_cursor.year, _cursor.month);
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfacePure,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(8, 8, 8, 10),
        child: _grid(cells),
      ),
    );
  }

  Widget _grid(List<CalendarCell> cells) {
    return Column(
      children: [
        Row(
          children: [
            IconButton.filledTonal(
              tooltip: 'Bulan sebelumnya',
              onPressed: _canGoBack ? () => _shift(-1) : null,
              icon: const Icon(Icons.chevron_left_rounded),
            ),
            Expanded(
              child: Text(
                '${monthNames[_cursor.month - 1]} ${_cursor.year}',
                textAlign: TextAlign.center,
                overflow: TextOverflow.ellipsis,
                style: AppTypography.titleMedium,
              ),
            ),
            TextButton(
              onPressed: _goToToday,
              style: TextButton.styleFrom(
                visualDensity: VisualDensity.compact,
                padding: const EdgeInsets.symmetric(horizontal: 8),
              ),
              child: const Text('Hari ini'),
            ),
            IconButton.filledTonal(
              tooltip: 'Bulan berikutnya',
              onPressed: () => _shift(1),
              icon: const Icon(Icons.chevron_right_rounded),
            ),
          ],
        ),
        const SizedBox(height: 6),
        Row(
          children: [
            for (final label in weekdayLabels)
              Expanded(
                child: Center(
                  child: Text(
                    label,
                    style: AppTypography.caption.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 4),
        GridView.count(
          crossAxisCount: 7,
          childAspectRatio: 0.78,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          children: [
            for (final cell in cells)
              _DayCell(
                key: ValueKey('day-${cell.key}'),
                cell: cell,
                mark: widget.marks[cell.key],
                selected: widget.selectedDay == cell.key,
                today: cell.key == _todayKey,
                disabled: isDayDisabled(
                  cell.key,
                  _todayKey,
                  widget.marks,
                  widget.mode,
                ),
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
  final bool disabled;
  final VoidCallback onTap;

  const _DayCell({
    super.key,
    required this.cell,
    required this.mark,
    required this.selected,
    required this.today,
    required this.disabled,
    required this.onTap,
  });

  Color get _textColor {
    if (selected) return Colors.white;
    if (disabled) return AppColors.textSubtle.withValues(alpha: 0.4);
    return cell.inMonth
        ? AppColors.textMain
        : AppColors.textSubtle.withValues(alpha: 0.6);
  }

  @override
  Widget build(BuildContext context) {
    final mark = this.mark;
    return Semantics(
      button: true,
      enabled: !disabled,
      selected: selected,
      label: '${cell.key}${mark == null ? '' : ', ${mark.count} jadwal'}',
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: disabled ? null : onTap,
        child: Container(
          margin: const EdgeInsets.all(2),
          padding: const EdgeInsets.all(4),
          decoration: BoxDecoration(
            color: selected
                ? AppColors.navy800
                : disabled
                ? AppColors.textSubtle.withValues(alpha: 0.05)
                : mark != null
                ? _toneColor(mark.tone).withValues(alpha: 0.06)
                : null,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: today && !selected ? AppColors.sky500 : AppColors.sky100,
              width: today && !selected ? 2 : 1,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                '${cell.day}',
                style: AppTypography.bodyMedium.copyWith(color: _textColor),
              ),
              if (mark != null)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  decoration: BoxDecoration(
                    color: selected
                        ? Colors.white.withValues(alpha: 0.2)
                        : _toneColor(mark.tone).withValues(alpha: 0.16),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    '${mark.count} slot',
                    maxLines: 1,
                    style: TextStyle(
                      fontSize: 9,
                      fontWeight: FontWeight.w700,
                      color: selected ? Colors.white : _toneColor(mark.tone),
                    ),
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
          Text(formatDayHeading(dayKeyValue), style: AppTypography.titleMedium),
          Text('$count jadwal', style: AppTypography.caption),
        ],
      ),
    );
  }
}
