import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/schedule_calendar.dart';
import 'package:healty_mobile/presentation/widgets/community/schedule_calendar.dart';

final _now = DateTime(2026, 12, 14, 10);
const _marks = {
  '2026-12-14': CalendarMark(count: 1, tone: CalendarTone.open),
  '2026-12-16': CalendarMark(count: 2, tone: CalendarTone.open),
};

Future<List<String>> _pumpCalendar(
  WidgetTester tester, {
  required CalendarMode mode,
  Map<String, CalendarMark> marks = const {},
  String? initialDay,
}) async {
  final taps = <String>[];
  await tester.pumpWidget(
    MaterialApp(
      home: Scaffold(
        body: Center(
          child: SizedBox(
            width: 360,
            child: ScheduleCalendar(
              mode: mode,
              marks: marks,
              selectedDay: null,
              onSelectDay: taps.add,
              now: _now,
              initialDay: initialDay,
            ),
          ),
        ),
      ),
    ),
  );
  return taps;
}

Finder _day(String key) => find.byKey(ValueKey('day-$key'));

void main() {
  testWidgets('patients can tap only days with open slots', (tester) async {
    final taps = await _pumpCalendar(
      tester,
      mode: CalendarMode.patient,
      marks: _marks,
    );

    await tester.tap(_day('2026-12-15'), warnIfMissed: false);
    expect(taps, isEmpty);
    await tester.tap(_day('2026-12-16'));
    expect(taps, ['2026-12-16']);
    expect(find.text('2 slot'), findsOneWidget);
  });

  testWidgets('doctors can tap today and future days but not past days', (
    tester,
  ) async {
    final taps = await _pumpCalendar(tester, mode: CalendarMode.doctor);

    await tester.tap(_day('2026-12-13'), warnIfMissed: false);
    expect(taps, isEmpty);
    await tester.tap(_day('2026-12-20'));
    await tester.tap(_day('2026-12-14'));
    expect(taps, ['2026-12-20', '2026-12-14']);
  });

  testWidgets('"Hari ini" returns to the current month and selects today', (
    tester,
  ) async {
    final taps = await _pumpCalendar(tester, mode: CalendarMode.doctor);

    await tester.tap(find.byTooltip('Bulan berikutnya'));
    await tester.pump();
    expect(find.text('Januari 2027'), findsOneWidget);

    await tester.tap(find.text('Hari ini'));
    await tester.pump();
    expect(find.text('Desember 2026'), findsOneWidget);
    expect(taps, ['2026-12-14']);
  });

  testWidgets('cannot navigate before the current month', (tester) async {
    await _pumpCalendar(tester, mode: CalendarMode.patient, marks: _marks);

    final back = tester.widget<IconButton>(
      find.widgetWithIcon(IconButton, Icons.chevron_left_rounded),
    );
    expect(back.onPressed, isNull);
  });

  testWidgets('opens on the month of initialDay', (tester) async {
    await _pumpCalendar(
      tester,
      mode: CalendarMode.patient,
      marks: const {
        '2027-01-05': CalendarMark(count: 1, tone: CalendarTone.open),
      },
      initialDay: '2027-01-05',
    );

    expect(find.text('Januari 2027'), findsOneWidget);
  });
}
