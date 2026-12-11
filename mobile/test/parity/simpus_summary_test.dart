import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/clinical_bundle_parser.dart';
import 'package:healty_mobile/domain/services/simpus_soap_formatter.dart';

import 'parity_fixtures.dart';

void main() {
  group('paritas simpus_summary', () {
    for (final c in loadParityCases('simpus_summary')) {
      test('${c.file}: ${c.description}', () {
        final text = formatSimpusSoapSummary(parseClinicalBundle(c.input));
        expect({'text': text}, c.expected);
      });
    }
  });
}
