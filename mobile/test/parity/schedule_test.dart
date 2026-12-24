// Paritas kalender jadwal dokter terhadap kontrak web (web/tests/contract/parity/schedule.test.ts).
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/community_entities.dart';
import 'package:healty_mobile/domain/services/schedule_calendar.dart';

import 'parity_fixtures.dart';

String _two(int v) => v.toString().padLeft(2, '0');
String _local(DateTime d) =>
    '${d.year}-${_two(d.month)}-${_two(d.day)}T${_two(d.hour)}:${_two(d.minute)}';

int _minutes(String hhmm) {
  final p = hhmm.split(':').map(int.parse).toList();
  return p[0] * 60 + p[1];
}

DoctorSlotEntity _slot(String id, String start, String end, [String? booked]) =>
    DoctorSlotEntity(
      id: id,
      startsAt: start,
      endsAt: end,
      kind: 'video',
      location: '',
      bookingStatus: booked,
    );

final _slots = [
  _slot('a', '2026-12-22T08:00:00', '2026-12-22T08:30:00'),
  _slot('b', '2026-12-22T13:00:00', '2026-12-22T13:45:00'),
  _slot('c', '2026-12-22T17:00:00', '2026-12-22T17:15:00'),
  _slot('d', '2026-12-23T09:00:00', '2026-12-23T09:30:00', 'confirmed'),
  _slot('e', '2026-12-21T09:00:00', '2026-12-21T09:30:00'),
  _slot('f', '2026-12-26T19:30:00', '2026-12-26T20:00:00'),
];

void main() {
  final features =
      <String, Map<String, dynamic> Function(Map<String, dynamic>)>{
        'slot_recurrence': (i) => {
          'starts': [
            for (final s in expandSlotStarts(
              fromDay: DateTime.parse(i['fromDay'] as String),
              toDay: DateTime.parse(i['toDay'] as String),
              weekdays: (i['weekdays'] as List).cast<int>().toSet(),
              startMinutes: _minutes(i['startTime'] as String),
              endMinutes: _minutes(i['endTime'] as String),
              durationMinutes: i['durationMinutes'] as int,
            ))
              _local(s),
          ],
        },
        'slot_next_available': (i) => {
          'ids': [
            for (final s in nextAvailableSlots(
              _slots,
              DateTime.parse(i['now'] as String),
              i['limit'] as int,
            ))
              s.id,
          ],
        },
        'slot_periods': (_) {
          final g = groupSlotsByPeriod(_slots);
          return {
            'pagi': [for (final s in g[DayPart.pagi]!) s.id],
            'siang': [for (final s in g[DayPart.siang]!) s.id],
            'malam': [for (final s in g[DayPart.malam]!) s.id],
          };
        },
        'slot_label_duration': (i) => {
          'label': formatNextSlot(
            i['iso'] as String,
            DateTime.parse(i['now'] as String),
          ),
          'minutes': slotDurationMinutes(
            _slot('x', i['iso'] as String, i['end'] as String),
          ),
        },
      };
  for (final entry in features.entries) {
    group('paritas ${entry.key}', () {
      for (final c in loadParityCases(entry.key)) {
        test('${c.file}: ${c.description}', () {
          expect(
            entry.value(Map<String, dynamic>.from(c.input as Map)),
            c.expected,
          );
        });
      }
    });
  }
}
