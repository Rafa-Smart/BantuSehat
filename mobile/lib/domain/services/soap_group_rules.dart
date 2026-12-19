import '../entities/soap_group_entity.dart';

/// Aturan validasi grup SOAP. Sama dengan `soap-group-rules.ts` di web dan `clean_name` di backend.
const int soapGroupNameMaxLength = 80;
const int soapRecordTitleMaxLength = 120;

/// Batas grup yang dikirim ke AI chat per pesan (sama dengan MAX_GROUPS_IN_CHAT di backend).
const int soapGroupsChatLimit = 10;

/// Batas rekam tunggal (di luar grup) per pesan (sama dengan MAX_RECORDS_IN_CHAT di backend).
const int soapRecordsChatLimit = 20;

/// Menambah atau melepas [groupId] dari pilihan chat. Tidak melewati [soapGroupsChatLimit].
List<String> toggleSoapGroupSelection(List<String> current, String groupId) {
  if (current.contains(groupId)) {
    return current.where((id) => id != groupId).toList(growable: false);
  }
  if (current.length >= soapGroupsChatLimit) return List.unmodifiable(current);
  return List.unmodifiable([...current, groupId]);
}

/// Menambah atau melepas [recordId] dari rekam tunggal pilihan chat. Tidak melewati [soapRecordsChatLimit].
List<String> toggleSoapRecordSelection(List<String> current, String recordId) {
  if (current.contains(recordId)) {
    return current.where((id) => id != recordId).toList(growable: false);
  }
  if (current.length >= soapRecordsChatLimit) return List.unmodifiable(current);
  return List.unmodifiable([...current, recordId]);
}

/// Rekam yang dibaca AI: anggota grup terpilih ditambah rekam tunggal, tanpa duplikat.
Set<String> coveredSoapRecordIds({
  required List<SoapGroupEntity> groups,
  required List<String> groupIds,
  required List<String> recordIds,
}) {
  final ids = <String>{...recordIds};
  for (final group in groups) {
    if (!groupIds.contains(group.id)) continue;
    ids.addAll(group.records.map((record) => record.recordId));
  }
  return ids;
}

/// Rekam yang ikut dari grup terpilih, supaya UI menandainya "ikut grup".
bool isSoapRecordInSelectedGroup({
  required List<SoapGroupEntity> groups,
  required List<String> groupIds,
  required String recordId,
}) {
  return groups.any(
    (group) =>
        groupIds.contains(group.id) &&
        group.records.any((record) => record.recordId == recordId),
  );
}

/// Merapikan spasi berlebih di awal, akhir, dan di antara kata.
String normalizeSoapLabel(String value) => value
    .trim()
    .split(RegExp(r'\s+'))
    .where((part) => part.isNotEmpty)
    .join(' ');

/// Mengembalikan pesan kesalahan, atau null bila nama grup valid.
String? validateSoapGroupName(String value) {
  final name = normalizeSoapLabel(value);
  if (name.isEmpty) return 'Nama grup tidak boleh kosong.';
  if (name.length > soapGroupNameMaxLength) {
    return 'Nama grup maksimal $soapGroupNameMaxLength karakter.';
  }
  return null;
}

/// Mengembalikan pesan kesalahan, atau null bila judul catatan valid.
String? validateSoapRecordTitle(String value) {
  final title = normalizeSoapLabel(value);
  if (title.isEmpty) return 'Judul catatan tidak boleh kosong.';
  if (title.length > soapRecordTitleMaxLength) {
    return 'Judul catatan maksimal $soapRecordTitleMaxLength karakter.';
  }
  return null;
}
