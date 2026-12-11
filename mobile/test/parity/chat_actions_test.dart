import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/mappers/chat_suggested_action_mapper.dart';

import 'parity_fixtures.dart';

void main() {
  group('paritas tombol saran AI', () {
    for (final c in loadParityCases('chat_actions')) {
      test('${c.file}: ${c.description}', () {
        expect(mapChatSuggestedAction(c.input)?.toParityJson(), c.expected);
      });
    }
  });
}
