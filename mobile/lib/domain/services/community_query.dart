import 'dart:convert';

/// Encoder `application/x-www-form-urlencoded` setara URLSearchParams:
/// hanya `A-Z a-z 0-9 * - . _` yang dibiarkan, spasi menjadi `+`.
String _formEncode(String value) {
  final out = StringBuffer();
  for (final byte in utf8.encode(value)) {
    final isAlnum =
        (byte >= 0x30 && byte <= 0x39) ||
        (byte >= 0x41 && byte <= 0x5A) ||
        (byte >= 0x61 && byte <= 0x7A);
    if (isAlnum ||
        byte == 0x2A ||
        byte == 0x2D ||
        byte == 0x2E ||
        byte == 0x5F) {
      out.writeCharCode(byte);
    } else if (byte == 0x20) {
      out.write('+');
    } else {
      out.write('%${byte.toRadixString(16).toUpperCase().padLeft(2, '0')}');
    }
  }
  return out.toString();
}

/// Port `listCommunityPosts` web: urutan `sort, limit, q, offset`.
String buildCommunityPostsQuery({
  String sort = 'new',
  int limit = 20,
  int offset = 0,
  String search = '',
}) {
  final params = <(String, String)>[('sort', sort), ('limit', '$limit')];
  final q = search.trim();
  if (q.isNotEmpty) params.add(('q', q));
  if (sort != 'new' && offset > 0) params.add(('offset', '$offset'));
  return params
      .map((p) => '${_formEncode(p.$1)}=${_formEncode(p.$2)}')
      .join('&');
}

/// Port `matchesCommunitySearch` web (caption + nama penulis, tak peka huruf).
bool matchesCommunitySearch(String caption, String authorName, String search) {
  final query = search.trim().toLowerCase();
  return query.isEmpty || '$caption $authorName'.toLowerCase().contains(query);
}

/// Ukuran halaman pesan DM dari backend.
const dmPageSize = 50;

bool hasMoreDmMessages(int pageLength) => pageLength == dmPageSize;

/// Halaman pesan lama di depan; yang id-nya sudah tampil dibuang.
List<T> mergeOlderDmMessages<T>(
  List<T> older,
  List<T> current,
  String Function(T) id,
) {
  final existing = current.map(id).toSet();
  return [...older.where((m) => !existing.contains(id(m))), ...current];
}

/// Gabungan hasil polling: unik per id (yang terbaru menang), urut created_at lalu id.
List<T> mergeRefreshedDmMessages<T>(
  List<T> current,
  List<T> rows, {
  required String Function(T) id,
  required String Function(T) createdAt,
}) {
  final merged = <String, T>{};
  for (final m in [...current, ...rows]) {
    merged[id(m)] = m;
  }
  return merged.values.toList()..sort((a, b) {
    final byTime = createdAt(a).compareTo(createdAt(b));
    return byTime != 0 ? byTime : id(a).compareTo(id(b));
  });
}
