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

  group('calendar selection helpers', () {
    final now = DateTime(2026, 12, 14, 10);
    final marks = buildSlotMarks([
      _slot('a', DateTime(2026, 12, 14, 14)),
      _slot('b', DateTime(2026, 12, 16, 9)),
    ]);

    test('isDayDisabled locks past days in both modes', () {
      for (final mode in CalendarMode.values) {
        expect(isDayDisabled('2026-12-13', '2026-12-14', marks, mode), isTrue);
      }
    });

    test('patients can pick only days that have open slots', () {
      bool disabled(String day) =>
          isDayDisabled(day, '2026-12-14', marks, CalendarMode.patient);
      expect(disabled('2026-12-14'), isFalse);
      expect(disabled('2026-12-16'), isFalse);
      expect(disabled('2026-12-15'), isTrue);
    });

    test('doctors can pick today and any future day', () {
      bool disabled(String day) =>
          isDayDisabled(day, '2026-12-14', const {}, CalendarMode.doctor);
      expect(disabled('2026-12-14'), isFalse);
      expect(disabled('2026-12-30'), isFalse);
    });

    test(
      'nextAvailableSlots skips booked and past slots and honours limit',
      () {
        final result = nextAvailableSlots(
          [
            _slot('late', DateTime(2026, 12, 16, 9)),
            _slot('past', DateTime(2026, 12, 14, 9)),
            _slot('booked', DateTime(2026, 12, 14, 12), booking: 'requested'),
            _slot('soon', DateTime(2026, 12, 14, 14)),
            _slot('next', DateTime(2026, 12, 15, 9)),
          ],
          now,
          2,
        );
        expect(result.map((s) => s.id), ['soon', 'next']);
        expect(nextAvailableSlots(const [], now, 3), isEmpty);
      },
    );

    test('groupSlotsByPeriod splits by local start hour', () {
      final grouped = groupSlotsByPeriod([
        _slot('m', DateTime(2026, 12, 14, 9)),
        _slot('n', DateTime(2026, 12, 14, 12)),
        _slot('a', DateTime(2026, 12, 14, 16, 30)),
        _slot('e', DateTime(2026, 12, 14, 17)),
        _slot('l', DateTime(2026, 12, 14, 23, 30)),
      ]);
      expect(grouped[DayPart.pagi]!.map((s) => s.id), ['m']);
      expect(grouped[DayPart.siang]!.map((s) => s.id), ['n', 'a']);
      expect(grouped[DayPart.malam]!.map((s) => s.id), ['e', 'l']);
    });

    test('formatNextSlot labels today, tomorrow, and later dates', () {
      String label(DateTime at) => formatNextSlot(at.toIso8601String(), now);
      expect(label(DateTime(2026, 12, 14, 14)), 'Hari ini 14:00');
      expect(label(DateTime(2026, 12, 15, 9)), 'Besok 09:00');
      expect(label(DateTime(2026, 12, 21, 14, 5)), 'Sen, 21 Des 14:05');
      expect(label(DateTime(2026, 12, 14, 23, 30)), 'Hari ini 23:30');
    });
  });

  test('member entity parses chat_allowed and next_slot_at', () {
    final member = CommunityMemberEntity.fromJson({
      'user_id': 'd1',
      'display_name': 'dr. A',
      'role': 'doctor',
      'chat_allowed': true,
      'next_slot_at': '2026-12-15T02:00:00+00:00',
    });
    expect(member.chatAllowed, isTrue);
    expect(member.nextSlotAt, '2026-12-15T02:00:00+00:00');
    final bare = CommunityMemberEntity.fromJson({'user_id': 'p1'});
    expect(bare.chatAllowed, isFalse);
    expect(bare.nextSlotAt, isNull);
  });

  test('slotDurationMinutes is the gap between start and end', () {
    final slot = DoctorSlotEntity(
      id: 'd',
      startsAt: DateTime(2026, 12, 15, 9).toUtc().toIso8601String(),
      endsAt: DateTime(2026, 12, 15, 9, 45).toUtc().toIso8601String(),
    );
    expect(slotDurationMinutes(slot), 45);
  });
}
