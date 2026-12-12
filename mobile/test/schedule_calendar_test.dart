import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/community_entities.dart';
import 'package:healty_mobile/domain/services/schedule_calendar.dart';

DoctorSlotEntity _slot(String id, DateTime start, {String? booking}) =>
    DoctorSlotEntity(
      id: id,
      startsAt: start.toIso8601String(),
      endsAt: start.add(const Duration(minutes: 20)).toIso8601String(),
      bookingStatus: booking,
    );

void main() {
  test('month grid has 42 cells starting on the Sunday before the 1st', () {
    final grid = buildMonthGrid(2026, 12); // 1 Des 2026 = Selasa
    expect(grid, hasLength(42));
    expect(grid.first.key, '2026-11-29');
    expect(grid.first.inMonth, isFalse);
    expect(grid[2].key, '2026-12-01');
    expect(grid[2].inMonth, isTrue);
  });

  test('groups slots by local day sorted by time', () {
    final grouped = groupSlotsByDay([
      _slot('b', DateTime(2026, 12, 14, 10)),
      _slot('a', DateTime(2026, 12, 14, 9)),
      _slot('c', DateTime(2026, 12, 15, 9)),
    ]);
    expect(grouped['2026-12-14']!.map((s) => s.id), ['a', 'b']);
    expect(grouped['2026-12-15'], hasLength(1));
  });

  test('expands back-to-back slots only on chosen weekdays', () {
    final starts = expandSlotStarts(
      fromDay: DateTime(2026, 12, 14), // Senin
      toDay: DateTime(2026, 12, 20),
      weekdays: {1, 3},
      startMinutes: 9 * 60,
      endMinutes: 10 * 60 + 30,
      durationMinutes: 30,
    );
    expect(starts.map((d) => '${dayKey(d)} ${d.hour}:${d.minute}'), [
      '2026-12-14 9:0', '2026-12-14 9:30', '2026-12-14 10:0',
      '2026-12-16 9:0', '2026-12-16 9:30', '2026-12-16 10:0',
    ]);
  });

  test('does not emit a slot running past the end time', () {
    final starts = expandSlotStarts(
      fromDay: DateTime(2026, 12, 14),
      toDay: DateTime(2026, 12, 14),
      weekdays: {1},
      startMinutes: 9 * 60,
      endMinutes: 9 * 60 + 50,
      durationMinutes: 30,
    );
    expect(starts, hasLength(1));
  });

  test('caps the batch at the server limit', () {
    final starts = expandSlotStarts(
      fromDay: DateTime(2026, 12, 1),
      toDay: DateTime(2027, 1, 31),
      weekdays: {0, 1, 2, 3, 4, 5, 6},
      startMinutes: 8 * 60,
      endMinutes: 18 * 60,
      durationMinutes: 15,
    );
    expect(starts, hasLength(maxSlotsPerRequest));
  });

  test('slot marks: pending outranks confirmed and open', () {
    final marks = buildSlotMarks([
      _slot('1', DateTime(2026, 12, 14, 9)),
      _slot('2', DateTime(2026, 12, 14, 10), booking: 'requested'),
      _slot('3', DateTime(2026, 12, 15, 9), booking: 'confirmed'),
    ]);
    expect(marks['2026-12-14']!.tone, CalendarTone.pending);
    expect(marks['2026-12-14']!.count, 2);
    expect(marks['2026-12-15']!.tone, CalendarTone.confirmed);
  });

  test('slot json defaults legacy slots to video', () {
    final slot = DoctorSlotEntity.fromJson({
      'id': 'x', 'starts_at': '2026-12-14T02:00:00Z', 'ends_at': '2026-12-14T02:20:00Z',
    });
    expect(slot.isInPerson, isFalse);
    expect(slotKindLabel(slot.kind), 'Video call');
  });

  test('day heading uses Indonesian weekday and month names', () {
    expect(formatDayHeading('2026-12-14'), 'Senin, 14 Desember 2026');
  });
}
