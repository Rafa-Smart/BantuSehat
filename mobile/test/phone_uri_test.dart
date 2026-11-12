import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/network/phone_uri.dart';

void main() {
  test('normalizes a valid facility phone number into a tel URI', () {
    expect(safePhoneUri('+62 (21) 555-0100').toString(), 'tel:+62215550100');
    expect(safePhoneUri('119').toString(), 'tel:119');
  });

  test('rejects schemes, extensions, control characters, and short values', () {
    for (final value in <String?>[
      'javascript:119',
      '119, tel:123',
      '021-555 ext 9',
      '119\n123',
      '12',
      '1234567890123456',
    ]) {
      expect(safePhoneUri(value), isNull, reason: value);
    }
    expect(safePhoneUri(null), isNull);
  });
}
