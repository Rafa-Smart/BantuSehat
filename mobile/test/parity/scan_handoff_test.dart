import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/lab_entity.dart';
import 'package:healty_mobile/domain/entities/scan_chat_handoff.dart';
import 'package:healty_mobile/domain/entities/skin_entity.dart';
import 'package:healty_mobile/domain/entities/wound_entity.dart';
import 'package:healty_mobile/domain/services/scan_chat_handoff_builder.dart';

import 'parity_fixtures.dart';

ScanChatHandoff _build(Map<String, dynamic> input) {
  final r = input['result'] as Map<String, dynamic>;
  switch (input['kind']) {
    case 'skin':
      final a = r['abcde'] as Map<String, dynamic>;
      return ScanChatHandoffBuilder.skin(
        SkinScanResultEntity(
          recordId: r['record_id'] as String,
          predictedClass: r['label'] as String,
          label: r['label'] as String,
          confidence: 0.9,
          abcde: AbcdeCriteriaEntity(
            asymmetry: a['asymmetry'] as bool,
            borderIrregularity: a['border_irregularity'] as bool,
            colorVariegation: a['color_variegation'] as bool,
            evolving: a['evolving'] as bool?,
            positiveVisualFindings: 0,
          ),
          classProbabilities: const [],
          riskCategory: r['risk_category'] as String,
          visualDescription: r['visual_description'] as String,
          recommendation: r['recommendation'] as String,
        ),
      );
    case 'wound':
      return ScanChatHandoffBuilder.wound(
        WoundScanResultEntity(
          recordId: r['record_id'] as String,
          woundType: 'abrasion',
          label: r['label'] as String,
          healingPhase: null,
          estimatedHealingMinDays: null,
          estimatedHealingMaxDays: null,
          estimatedHealingDays: null,
          isInfected: r['is_infected'] as bool,
          tetanusRisk: r['tetanus_risk'] as bool,
          emergencyLevel: r['emergency_level'] as String,
          firstAid: const WoundFirstAidGuidanceEntity(
            dos: [],
            donts: [],
            immediateCleanInstruction: '',
          ),
          recommendation: r['recommendation'] as String,
        ),
      );
    case 'lab':
      return ScanChatHandoffBuilder.lab(
        LabScanResultEntity(
          recordId: r['record_id'] as String?,
          biomarkers: [
            for (final b in (r['biomarkers'] as List).cast<Map<String, dynamic>>())
              LabBiomarkerEntity(
                testName: b['test_name'] as String,
                loincCode: 'x',
                value: (b['value'] as num).toDouble(),
                unit: b['unit'] as String,
                status: BiomarkerStatus.fromString(b['status'] as String),
              ),
          ],
          hasPanicValues: false,
          panicAlerts: const [],
          summary: r['summary'] as String,
          citations: const [],
        ),
      );
    default:
      return ScanChatHandoffBuilder.earlyDetection(
        instrumentLabel: r['instrument_label'] as String,
        summary: r['summary'] as String,
        status: r['status'] as String?,
        reliability: r['reliability'] as String?,
        measurementId: r['measurement_id'] as String?,
      );
  }
}

void main() {
  group('paritas rujukan scan ke chat', () {
    for (final c in loadParityCases('scan_handoff')) {
      test('${c.file}: ${c.description}', () {
        final handoff = _build(c.input as Map<String, dynamic>);
        expect(
          {'prompt': handoff.prompt, 'referral_source': handoff.referralSource},
          c.expected,
        );
      });
    }
  });
}
