/// Mengambil token dari tautan SOAP bersama atau dari token mentah.
///
/// Menerima `…/soap/share#token=ABC`, `…/soap/share?token=ABC`, atau `ABC`.
/// Mengembalikan null jika tidak ada token yang valid.
String? extractSoapShareToken(String input) {
  final value = input.trim();
  if (value.isEmpty) return null;

  final fromUri = _tokenFromUri(value);
  if (fromUri != null) return fromUri;

  final looksLikeToken = RegExp(r'^[A-Za-z0-9_\-]{16,128}$').hasMatch(value);
  return looksLikeToken ? value : null;
}

String? _tokenFromUri(String value) {
  if (!value.contains('token=')) return null;
  final uri = Uri.tryParse(value);
  if (uri == null) return null;
  final fragment = uri.fragment;
  final candidates = [
    if (fragment.isNotEmpty) Uri.splitQueryString(fragment)['token'],
    uri.queryParameters['token'],
  ];
  for (final token in candidates) {
    if (token != null && token.isNotEmpty) return token;
  }
  return null;
}
