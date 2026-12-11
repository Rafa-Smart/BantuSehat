import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/guide_content.dart';

import 'parity_fixtures.dart';

void main() {
  group('paritas panduan', () {
    for (final c in loadParityCases('panduan')) {
      test('${c.file}: ${c.description}', () {
        expect(
          guideHeadings(),
          (c.expected as Map<String, dynamic>)['headings'],
        );
      });
    }
  });
}
