import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/mappers/chat_conversation_list_mapper.dart';

import 'parity_fixtures.dart';

Object? _run(Object? input) {
  try {
    return mapChatConversationList(input)
        .map((s) => {
              'consultationId': s.consultationId,
              'createdAt': s.createdAt,
              'title': s.title,
              'urgency': s.urgency,
              'isEmergency': s.isEmergency,
            })
        .toList();
  } on FormatException catch (e) {
    return {'error': e.message};
  }
}

void main() {
  group('paritas daftar riwayat chat', () {
    for (final c in loadParityCases('chat_history_list')) {
      test('${c.file}: ${c.description}', () {
        expect(_run(c.input), c.expected);
      });
    }
  });
}
