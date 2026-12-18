/// Aturan validasi grup SOAP. Sama dengan `soap-group-rules.ts` di web dan `clean_name` di backend.
const int soapGroupNameMaxLength = 80;
const int soapRecordTitleMaxLength = 120;

/// Merapikan spasi berlebih di awal, akhir, dan di antara kata.
String normalizeSoapLabel(String value) =>
    value.trim().split(RegExp(r'\s+')).where((part) => part.isNotEmpty).join(' ');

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
