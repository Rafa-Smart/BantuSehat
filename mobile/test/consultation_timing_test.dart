import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/consultation_timing.dart';

void main() {
  final startsAt = DateTime(2026, 12, 14, 10);

  group('noShowDeadline', () {
    test('waits 5 minutes after the scheduled start when joining early', () {
      final deadline = noShowDeadline(
        startsAt,
        startsAt.subtract(const Duration(minutes: 5)),
      );
      expect(deadline, startsAt.add(const Duration(minutes: 5)));
    });

    test('waits 5 minutes after joining when joining after the start', () {
      final joinedAt = startsAt.add(const Duration(minutes: 7));
      expect(
        noShowDeadline(startsAt, joinedAt),
        startsAt.add(const Duration(minutes: 12)),
      );
    });
  });
}
