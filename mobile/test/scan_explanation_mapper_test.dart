import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/mappers/scan_explanation_mapper.dart';

void main() {
  test('keeps valid sections and drops items with unknown source', () {
    final result = mapScanExplanation({
      'notice': 'Ini bukan diagnosis',
      'sections': [
        {
          'id': 'temuan',
          'title': 'Yang terbaca dari foto',
          'items': [
            {'text': 'Bercak cokelat', 'source': 'ai'},
            {'text': 'dikarang', 'source': 'lain'},
          ],
        },
        {'id': 'kosong', 'title': 'Kosong', 'items': []},
      ],
    });
    expect(result, isNotNull);
    expect(result!.sections, hasLength(1));
    expect(result.sections.first.items, hasLength(1));
    expect(result.sections.first.items.first.source, 'ai');
  });

  test('returns null for missing or malformed data', () {
    expect(mapScanExplanation(null), isNull);
    expect(mapScanExplanation({'sections': 'x'}), isNull);
    expect(mapScanExplanation({'sections': []}), isNull);
  });
}
