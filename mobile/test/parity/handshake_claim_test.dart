import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/handshake_claim_validation.dart';

import 'parity_fixtures.dart';

void main() {
  group('paritas handshake_claim', () {
    for (final c in loadParityCases('handshake_claim')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        final expected = c.expected as Map<String, dynamic>;
        if (expected.containsKey('error')) {
          expect(
            () => validateHandshakeClaim(
              i['handshake_id'] as String,
              i['pin'] as String,
            ),
            throwsA(
              isA<HandshakeValidationException>().having(
                (e) => e.message,
                'message',
                expected['error'],
              ),
            ),
          );
        } else {
          final ok = expected['ok'] as Map<String, dynamic>;
          final result = validateHandshakeClaim(
            i['handshake_id'] as String,
            i['pin'] as String,
          );
          expect(result.handshakeId, ok['handshake_id']);
          expect(result.pin, ok['pin']);
        }
      });
    }
  });
}
