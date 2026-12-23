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

const _sourceLabels = <String, String>{
  'consultation': 'Wawancara chat AI',
  'screening': 'Wawancara skrining',
  'measurement': 'Deteksi dini',
  'lab': 'Scan lab',
  'skin': 'Scan kulit',
  'wound': 'Scan luka',
  'manual_note': 'Catatan tambahan',
};

/// Nama sumber yang ramah pasien; setara `soapSourceLabel` web.
String soapSourceLabel(String sourceType) =>
    _sourceLabels[sourceType] ?? 'Data klinis lain';

/// Label "Dari: …" linimasa: nama sumber unik, urutan pertama muncul (seperti web).
String soapEntrySourceNames(List<String> sourceTypes) =>
    {for (final type in sourceTypes) soapSourceLabel(type)}.join(', ');

bool _isSameDay(DateTime a, DateTime b) =>
    a.year == b.year && a.month == b.month && a.day == b.day;
