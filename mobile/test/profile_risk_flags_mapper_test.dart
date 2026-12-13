import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/mappers/profile_risk_flags_mapper.dart';

void main() {
  test('returns empty list for missing or non-list input', () {
    expect(mapProfileRiskFlags(null), isEmpty);
    expect(mapProfileRiskFlags('bukan daftar'), isEmpty);
  });

  test('trims, drops blanks, and caps length and count', () {
    final long = 'x' * 400;
    final result = mapProfileRiskFlags([
      '  Diabetes  ',
      '',
      long,
      ...List.generate(20, (i) => 'faktor $i'),
    ]);
    expect(result.first, 'Diabetes');
    expect(result[1].length, 300);
    expect(result.length, 10);
    expect(result.contains(''), isFalse);
  });
}
