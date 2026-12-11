import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/mappers/skin_scan_mapper.dart';

Map<String, dynamic> _payload({Object? visualDescription}) => {
  'record_id': ' skin-1 ',
  'predicted_class': 'Nevus',
  'confidence': 0.7,
  'risk_level': 'low',
  'visual_description': visualDescription,
  'abcde': {
    'asymmetry_detected': false,
    'border_irregular': false,
    'color_variation_count': 1,
    'estimated_diameter_mm': null,
    'evolving_signs': null,
  },
  'kemenkes_triage_guideline': 'Pantau perubahan.',
  'citations': [],
};

void main() {
  test('maps the visual description like the web mapper', () {
    final result = mapSkinScanResponse(
      _payload(visualDescription: '  Lesi cokelat bulat dengan tepi rata.  '),
    );
    expect(result.visualDescription, 'Lesi cokelat bulat dengan tepi rata.');
    expect(result.recordId, 'skin-1');
  });

  test('rejects a missing or too-short visual description like the web', () {
    expect(() => mapSkinScanResponse(_payload()), throwsFormatException);
    expect(
      () => mapSkinScanResponse(_payload(visualDescription: 'pendek')),
      throwsFormatException,
    );
  });
}
