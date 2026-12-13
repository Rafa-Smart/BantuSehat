import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/mappers/sos_trigger_mapper.dart';

import 'parity_fixtures.dart';

void main() {
  group('paritas sos_trigger', () {
    for (final c in loadParityCases('sos_trigger')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        final body = buildSosTriggerBody(
          triggerSource: i['trigger_source'] as String,
          customMessage: i['custom_message'] as String?,
          latitude: (i['latitude'] as num?)?.toDouble(),
          longitude: (i['longitude'] as num?)?.toDouble(),
          accuracyMeters: (i['accuracy_meters'] as num?)?.toDouble(),
        );
        expect(body, c.expected);
      });
    }
  });
}
