import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/soap_entity.dart';
import 'package:healty_mobile/domain/services/soap_timeline.dart';

SoapHistoryItemEntity _record(String id, DateTime createdAt) =>
    SoapHistoryItemEntity(
      recordId: id,
      recordNumber: id,
      createdAt: createdAt.toUtc().toIso8601String(),
      chiefComplaint: '',
      clinicalSummary: '',
      version: 1,
      entriesCount: 1,
    );


void main() {
  final now = DateTime(2026, 12, 17, 18);

  test('findSameDayRecord picks the record from the same local day', () {
    final records = [
      _record('kemarin', DateTime(2026, 12, 16, 20)),
      _record('hari-ini', DateTime(2026, 12, 17, 8, 30)),
    ];
    expect(findSameDayRecord(records, now)?.recordId, 'hari-ini');
  });

  test('findSameDayRecord returns null when no record exists today', () {
    final records = [_record('kemarin', DateTime(2026, 12, 16, 20))];
    expect(findSameDayRecord(records, now), isNull);
  });

  test('soapEntrySourceNames memakai label jenis sumber unik seperti web', () {
    expect(
      soapEntrySourceNames(['lab', 'lab', 'consultation', 'lainnya']),
      'Scan lab, Wawancara chat AI, Data klinis lain',
    );
  });
}
