import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/consultation_timing.dart';

import 'parity_fixtures.dart';

void main() {
  group('paritas consultation_timing', () {
    for (final c in loadParityCases('consultation_timing')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        final startsAt = i['starts_at'] == null ? null : DateTime.parse(i['starts_at'] as String);
        final endsAt = i['ends_at'] == null ? null : DateTime.parse(i['ends_at'] as String);
        final t = getAppointmentTimeState(
          startsAt: startsAt,
          endsAt: endsAt,
          nowMs: i['now_ms'] as int,
        );
        expect({
          'state': t.state.name,
          'ms_until_open': t.msUntilOpen,
          'ms_until_end': t.msUntilEnd,
        }, c.expected);
      });
    }
  });

  group('paritas consultation_countdown', () {
    for (final c in loadParityCases('consultation_countdown')) {
      test('${c.file}: ${c.description}', () {
        final ms = (c.input as Map<String, dynamic>)['ms'] as int;
        expect({'text': formatCountdown(ms)}, c.expected);
      });
    }
  });
}
