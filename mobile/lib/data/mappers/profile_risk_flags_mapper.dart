/// Mengubah `profile_risk_flags` dari respons backend menjadi daftar teks yang dibatasi panjangnya.
List<String> mapProfileRiskFlags(Object? raw) {
  if (raw is! List) return const [];
  return raw
      .map((item) => item.toString().trim())
      .where((item) => item.isNotEmpty)
      .map((item) => item.length > 300 ? item.substring(0, 300) : item)
      .take(10)
      .toList(growable: false);
}
