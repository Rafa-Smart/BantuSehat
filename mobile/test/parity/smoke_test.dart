import 'package:flutter_test/flutter_test.dart';

import 'parity_fixtures.dart';

void main() {
  test('parity loader reads the shared contracts/parity folder', () {
    final cases = loadParityCases('_smoke');
    expect(cases, hasLength(1));
    expect(cases.first.expected, cases.first.input);
  });
}
