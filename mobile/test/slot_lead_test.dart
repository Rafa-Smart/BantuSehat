import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/community_entities.dart';
import 'package:healty_mobile/domain/services/schedule_calendar.dart';

void main() {
  final now = DateTime(2026, 12, 25, 14);

  test('membuang jam yang sudah lewat dan kurang dari 5 menit lagi', () {
    final result = splitBookableStarts([
      now.subtract(const Duration(hours: 1)),
      now.add(const Duration(minutes: 4, seconds: 59)),
      now.add(slotMinLead),
      now.add(const Duration(hours: 1)),
    ], now);

    expect(result.skipped, 2);
    expect(result.valid, [
      now.add(slotMinLead),
      now.add(const Duration(hours: 1)),
    ]);
  });

  test('semua jam cukup jauh tidak ada yang dibuang', () {
    final result = splitBookableStarts([
      now.add(const Duration(minutes: 10)),
    ], now);

    expect(result.skipped, 0);
    expect(result.valid, hasLength(1));
  });

  test('label status pasien tidak hadir', () {
    expect(formatAppointmentStatusId('no_show'), 'Pasien tidak hadir');
  });
}
