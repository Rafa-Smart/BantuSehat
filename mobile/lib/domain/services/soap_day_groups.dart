import '../entities/soap_entity.dart';

/// Rekam SOAP yang dikelompokkan dalam satu hari lokal.
class SoapDayGroup {
  const SoapDayGroup({required this.day, required this.items});

  /// Tanggal lokal (tanpa jam). Null bila waktu simpan tidak valid.
  final DateTime? day;

  /// Rekam hari itu, diurutkan dari yang paling awal (timeline).
  final List<SoapHistoryItemEntity> items;
}

/// Mengelompokkan riwayat per hari lokal. Hari terbaru di atas; waktu tidak valid di bawah.
List<SoapDayGroup> groupSoapHistoryByDay(List<SoapHistoryItemEntity> records) {
  final byDay = <DateTime, List<SoapHistoryItemEntity>>{};
  final unknown = <SoapHistoryItemEntity>[];
  for (final record in records) {
    final created = DateTime.tryParse(record.createdAt)?.toLocal();
    if (created == null) {
      unknown.add(record);
      continue;
    }
    final day = DateTime(created.year, created.month, created.day);
    byDay.putIfAbsent(day, () => []).add(record);
  }
  final days = byDay.keys.toList()..sort((a, b) => b.compareTo(a));
  return [
    for (final day in days)
      SoapDayGroup(day: day, items: _byCreatedAt(byDay[day]!)),
    if (unknown.isNotEmpty) SoapDayGroup(day: null, items: unknown),
  ];
}

List<SoapHistoryItemEntity> _byCreatedAt(List<SoapHistoryItemEntity> items) {
  DateTime instant(SoapHistoryItemEntity item) =>
      DateTime.tryParse(item.createdAt) ??
      DateTime.fromMillisecondsSinceEpoch(0);
  return [...items]..sort((a, b) => instant(a).compareTo(instant(b)));
}
