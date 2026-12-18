import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/soap_entity.dart';
import 'package:healty_mobile/domain/services/soap_day_groups.dart';

SoapHistoryItemEntity _record(String id, String createdAt) =>
    SoapHistoryItemEntity(
      recordId: id,
      recordNumber: id,
      createdAt: createdAt,
      chiefComplaint: '',
      clinicalSummary: '',
      version: 1,
      entriesCount: 1,
    );

void main() {
  test('groups per local day, newest day first, timeline oldest first', () {
    final groups = groupSoapHistoryByDay([
      _record('a', DateTime(2026, 12, 16, 9).toUtc().toIso8601String()),
      _record('c', DateTime(2026, 12, 17, 15, 21).toUtc().toIso8601String()),
      _record('b', DateTime(2026, 12, 17, 8, 5).toUtc().toIso8601String()),
    ]);

    expect(groups.map((g) => g.day), [DateTime(2026, 12, 17), DateTime(2026, 12, 16)]);
    expect(groups[0].items.map((r) => r.recordId), ['b', 'c']);
    expect(groups[1].items.map((r) => r.recordId), ['a']);
  });

  test('records with invalid timestamps go to a last group without a day', () {
    final groups = groupSoapHistoryByDay([
      _record('x', 'bukan-tanggal'),
      _record('y', DateTime(2026, 12, 17).toUtc().toIso8601String()),
    ]);

    expect(groups.length, 2);
    expect(groups.last.day, isNull);
    expect(groups.last.items.single.recordId, 'x');
  });
}
