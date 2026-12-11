import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/screening_entities.dart';

import 'parity_fixtures.dart';

void main() {
  group('paritas screening_option', () {
    for (final c in loadParityCases('screening_option')) {
      test('${c.file}: ${c.description}', () {
        final opt = ScreeningOptionEntity.fromJson(c.input as Map<String, dynamic>);
        expect({
          'value': opt.value,
          'label': opt.label,
          'points': opt.points,
          'handoff': opt.handoff,
        }, c.expected);
      });
    }
  });
}
