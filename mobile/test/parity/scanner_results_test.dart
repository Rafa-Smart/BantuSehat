// Paritas pengurai hasil Pindai terhadap kontrak web
// (web/tests/contract/parity/scanner-results.test.ts).
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/mappers/lab_scan_mapper.dart';
import 'package:healty_mobile/data/mappers/scan_history_mapper.dart';
import 'package:healty_mobile/data/mappers/skin_scan_mapper.dart';
import 'package:healty_mobile/data/mappers/wound_scan_mapper.dart';

import 'parity_fixtures.dart';

Map<String, dynamic> _attempt(Map<String, dynamic> Function() fn) {
  try {
    return fn();
  } on FormatException catch (e) {
    return {'error': e.message};
  }
}

Map<String, dynamic> _input(dynamic raw) =>
    Map<String, dynamic>.from(raw as Map);

Map<String, dynamic> _lab(dynamic raw) => _attempt(() {
  final r = mapLabScanResponse(_input(raw));
  return {
    'record_id': r.recordId,
    'summary': r.summary,
    'has_panic': r.hasPanicValues,
    'panic_alerts': r.panicAlerts,
    'cited_guidelines': r.citedGuidelines,
    'citation_count': r.citations.length,
    'reported_percentages': [
      for (final p in r.reportedPercentages)
        {'test_name': p.testName, 'value': p.value},
    ],
    'biomarkers': [
      for (final b in r.biomarkers)
        {
          'name': b.testName,
          'code': b.loincCode,
          'value': b.value,
          'unit': b.unit,
          'status': b.status.name,
          'ref_low': b.refLow,
          'ref_high': b.refHigh,
          'description': b.description,
          'reference_source': b.referenceSource,
        },
    ],
  };
});

Map<String, dynamic> _skin(dynamic raw) => _attempt(() {
  final r = mapSkinScanResponse(_input(raw));
  return {
    'record_id': r.recordId,
    'predicted_class': r.predictedClass,
    'confidence': r.confidence,
    'risk': r.riskCategory,
    'visual_description': r.visualDescription,
    'recommendation': r.recommendation,
    'abcde': {
      'asymmetry': r.abcde.asymmetry,
      'border': r.abcde.borderIrregularity,
      'color': r.abcde.colorVariegation,
      'diameter_gt_6mm': r.abcde.diameterGreaterThan6mm,
      'evolving': r.abcde.evolving,
      'positive': r.abcde.positiveVisualFindings,
    },
    'class_probabilities': [
      for (final p in r.classProbabilities)
        {'code': p.classCode, 'label': p.label, 'probability': p.probability},
    ],
    'has_overlay': r.focusOverlayBase64 != null,
    'citation_count': r.citations.length,
    'profile_risk_flags': r.profileRiskFlags,
  };
});

Map<String, dynamic> _wound(dynamic raw) => _attempt(() {
  final r = mapWoundScanResponse(_input(raw));
  return {
    'record_id': r.recordId,
    'wound_type': r.woundType,
    'burn_degree': r.burnDegree,
    'healing_phase': r.healingPhase,
    'min_days': r.estimatedHealingMinDays,
    'max_days': r.estimatedHealingMaxDays,
    'infected': r.isInfected,
    'tetanus': r.tetanusRisk,
    'emergency': r.emergencyLevel,
    'dos': r.firstAid.dos,
    'donts': r.firstAid.donts,
    'recommendation': r.recommendation,
    'citation_count': r.citations.length,
    'profile_risk_flags': r.profileRiskFlags,
  };
});

dynamic _history(dynamic Function() fn) {
  try {
    return fn();
  } on FormatException catch (e) {
    return {'error': e.message};
  }
}

dynamic _skinHistory(dynamic raw) => _history(
  () => [
    for (final r in mapSkinScanHistory(raw))
      {
        'record_id': r.recordId,
        'predicted_class': r.predictedClass,
        'confidence': r.confidence,
        'risk': r.riskLevel,
        'image_url': r.imageUrl,
        'focus_overlay_url': r.focusOverlayUrl,
        'created_at': r.createdAt,
      },
  ],
);

dynamic _woundHistory(dynamic raw) => _history(
  () => [
    for (final r in mapWoundScanHistory(raw))
      {
        'record_id': r.recordId,
        'wound_type': r.woundType,
        'infection': r.infectionSigns,
        'tetanus': r.tetanusRisk,
        'emergency': r.emergencyLevel,
        'summary': r.clinicalSummary,
        'image_url': r.imageUrl,
        'created_at': r.createdAt,
      },
  ],
);

void main() {
  final features = <String, dynamic Function(dynamic)>{
    'skin_scan_history': _skinHistory,
    'wound_scan_history': _woundHistory,
    'lab_scan_result': _lab,
    'skin_scan_result': _skin,
    'wound_scan_result': _wound,
  };
  for (final entry in features.entries) {
    group('paritas ${entry.key}', () {
      for (final c in loadParityCases(entry.key)) {
        test('${c.file}: ${c.description}', () {
          expect(entry.value(c.input), c.expected);
        });
      }
    });
  }
}
