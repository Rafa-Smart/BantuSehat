import '../entities/soap_entity.dart';

/// Satu catatan SOAP per hari: rekam yang dibuat pada tanggal lokal yang sama dengan [now].
/// Mengembalikan null bila belum ada rekam untuk hari itu.
SoapHistoryItemEntity? findSameDayRecord(
  List<SoapHistoryItemEntity> records,
  DateTime now,
) {
  for (final record in records) {
    final created = DateTime.tryParse(record.createdAt)?.toLocal();
    if (created != null && _isSameDay(created, now)) return record;
  }
  return null;
}

/// Nama sumber yang ditampilkan pada linimasa catatan, tanpa duplikat.
String soapEntrySourceNames(List<SoapEntryBasisEntity> basis) {
  final names = <String>{
    for (final item in basis)
      if (item.title.isNotEmpty) item.title,
  };
  return names.join(', ');
}

bool _isSameDay(DateTime a, DateTime b) =>
    a.year == b.year && a.month == b.month && a.day == b.day;
