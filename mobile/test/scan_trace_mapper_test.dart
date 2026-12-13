import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/mappers/scan_trace_mapper.dart';

void main() {
  test('keeps only valid steps with known statuses', () {
    final steps = mapScanTrace([
      {'index': 1, 'name': 'validasi_input', 'status': 'ok', 'detail': 'valid'},
      {'index': 2, 'name': 'konteks_profil', 'status': 'skipped', 'detail': ''},
      {'index': 3, 'name': 'x', 'status': 'unknown', 'detail': ''},
      'bukan peta',
    ]);
    expect(steps.map((s) => s.name), ['validasi_input', 'konteks_profil']);
    expect(steps[1].status, 'skipped');
  });

  test('returns empty for non-list input and caps detail length', () {
    expect(mapScanTrace(null), isEmpty);
    final steps = mapScanTrace([
      {'index': 1, 'name': 'a', 'status': 'ok', 'detail': 'y' * 500},
    ]);
    expect(steps.single.detail.length, 160);
  });
}
