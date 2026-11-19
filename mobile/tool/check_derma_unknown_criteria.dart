import 'dart:convert';
import 'dart:io';

import 'package:healty_mobile/data/models/derma_model.dart';

void main() {
  final result = SkinScanResultModel.fromJson({
    'record_id': 'scan-1',
    'predicted_class': 'Tahi lalat (skrining model)',
    'confidence': 0.72,
    'risk_level': 'unknown',
    'abcde': {
      'asymmetry_detected': false,
      'border_irregular': false,
      'color_variation_count': 1,
      'detected_colors': ['brown'],
      'estimated_diameter_mm': null,
      'evolving_signs': null,
      'clinical_notes': 'Diameter/history unavailable from a single photo.',
    },
    'focus_overlay_base64': '',
    'visualization_type': 'approximate_focus_box',
    'kemenkes_triage_guideline': 'Risk unknown; clinician evaluation advised.',
    'medical_disclaimer': 'Screening only.',
    'citations': <dynamic>[],
  });

  if (result.riskLevel != 'unknown' ||
      result.abcde.estimatedDiameterMm != null ||
      result.abcde.evolvingSigns != null) {
    throw StateError('Unknown DermaScan criteria were not preserved.');
  }
  // Ensure output stays JSON-compatible for the same nullable contract.
  jsonEncode({
    'risk_level': result.riskLevel,
    'estimated_diameter_mm': result.abcde.estimatedDiameterMm,
    'evolving_signs': result.abcde.evolvingSigns,
  });
  stdout.writeln(
    'PASS: DermaScan keeps unmeasured diameter and unknown evolution null.',
  );
}
