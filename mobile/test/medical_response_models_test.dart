import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/models/derma_model.dart';
import 'package:healty_mobile/data/models/facility_model.dart';
import 'package:healty_mobile/data/models/lab_report_model.dart';
import 'package:healty_mobile/data/models/wound_model.dart';

void main() {
  test('LabScan does not turn missing values into normal results', () {
    expect(
      () => LabTestItemModel.fromJson({'test_name': 'Hemoglobin'}),
      throwsFormatException,
    );
    expect(
      () => LabScanResultModel.fromJson({'items': []}),
      throwsFormatException,
    );
  });

  test('DermaScan does not invent a benign class or 90 percent confidence', () {
    expect(() => SkinScanResultModel.fromJson({}), throwsFormatException);
    expect(
      () => ABCDEModel.fromJson({'asymmetry_detected': false}),
      throwsFormatException,
    );
  });

  test(
    'DermaScan names the focus-box annotation honestly and keeps old API alias',
    () {
      final payload = <String, dynamic>{
        'record_id': 'skin-1',
        'predicted_class': 'Lesi kulit (skrining model)',
        'confidence': 0.5,
        'risk_level': 'unknown',
        'abcde': {
          'asymmetry_detected': false,
          'border_irregular': false,
          'color_variation_count': 1,
          'detected_colors': ['brown'],
          'estimated_diameter_mm': null,
          'evolving_signs': null,
          'clinical_notes': 'Diameter and evolution need additional evidence.',
        },
        'focus_overlay_base64': 'new-focus-box-png',
        'visualization_type': 'approximate_focus_box',
        'gradcam_base64': 'legacy-alias-png',
        'kemenkes_triage_guideline': 'Minta penilaian tenaga kesehatan.',
        'medical_disclaimer': 'Skrining awal, bukan diagnosis.',
        'citations': [
          {
            'source_title': 'Pedoman Kementerian Kesehatan',
            'source_chapter': 'Lesi kulit',
            'page_number': 3,
            'source_url': 'https://kemkes.go.id/pedoman',
          },
        ],
      };
      final result = SkinScanResultModel.fromJson(payload);

      expect(result.focusOverlayBase64, 'new-focus-box-png');
      expect(
        result.citations.single.sourceTitle,
        'Pedoman Kementerian Kesehatan',
      );
      expect(result.citations.single.pageNumber, 3);
      final oldServerPayload = Map<String, dynamic>.from(payload)
        ..remove('focus_overlay_base64')
        ..remove('visualization_type');
      expect(
        SkinScanResultModel.fromJson(oldServerPayload).focusOverlayBase64,
        'legacy-alias-png',
      );
      expect(
        () => SkinScanResultModel.fromJson({
          'record_id': 'skin-1',
          'predicted_class': 'Lesi kulit',
          'confidence': 0.5,
          'risk_level': 'unknown',
          'abcde': {
            'asymmetry_detected': false,
            'border_irregular': false,
            'color_variation_count': 1,
            'detected_colors': ['brown'],
            'estimated_diameter_mm': null,
            'evolving_signs': null,
            'clinical_notes': '',
          },
          'focus_overlay_base64': '',
          'visualization_type': 'gradcam',
          'kemenkes_triage_guideline': 'Minta penilaian.',
          'medical_disclaimer': 'Skrining.',
        }),
        throwsFormatException,
      );
    },
  );

  test(
    'DermaScan preserves diameter and evolution as unknown without evidence',
    () {
      final assessment = ABCDEModel.fromJson({
        'asymmetry_detected': false,
        'border_irregular': false,
        'color_variation_count': 1,
        'detected_colors': ['brown'],
        'estimated_diameter_mm': null,
        'evolving_signs': null,
        'clinical_notes':
            'Diameter needs a scale; changes need patient history.',
      });
      expect(assessment.estimatedDiameterMm, isNull);
      expect(assessment.evolvingSigns, isNull);
    },
  );

  test(
    'WoundScan does not invent healing estimates or negative warning signs',
    () {
      expect(() => WoundScanResultModel.fromJson({}), throwsFormatException);
      expect(() => FirstAidStepModel.fromJson({}), throwsFormatException);
    },
  );

  test(
    'WoundScan accepts unknown phase and recovery time without defaults',
    () {
      final wound = WoundScanResultModel.fromJson({
        'record_id': 'wound-1',
        'wound_type': 'Pola luka yang perlu dinilai',
        'healing_phase': null,
        'estimated_healing_min_days': null,
        'estimated_healing_max_days': null,
        'infection_signs': false,
        'tetanus_risk': false,
        'emergency_level': 'yellow',
        'clinical_summary':
            'Fase dan lama pemulihan belum dapat ditentukan dari satu foto.',
        'first_aid_steps': [
          {
            'step_number': 1,
            'title': 'Minta penilaian',
            'instruction':
                'Cari penilaian tenaga kesehatan bila luka memburuk.',
            'is_do_not': false,
          },
        ],
        'anti_myth_warnings': <String>[],
        'medical_disclaimer': 'Bukan diagnosis.',
        'citations': [
          {
            'source_title': 'Panduan Perawatan Luka',
            'source_chapter': 'Pertolongan pertama',
            'page_number': 7,
            'source_url': 'https://kemkes.go.id/perawatan-luka',
          },
        ],
      });
      expect(wound.healingPhase, isNull);
      expect(wound.estimatedHealingMinDays, isNull);
      expect(wound.estimatedHealingMaxDays, isNull);
      expect(wound.citations.single.sourceTitle, 'Panduan Perawatan Luka');
      expect(wound.citations.single.pageNumber, 7);
      expect(
        () => WoundScanResultModel.fromJson({
          'record_id': 'wound-1',
          'wound_type': 'Pola luka',
          'healing_phase': null,
          'estimated_healing_min_days': null,
          'estimated_healing_max_days': null,
          'infection_signs': false,
          'tetanus_risk': false,
          'emergency_level': 'critical',
          'clinical_summary': 'Perlu pemeriksaan.',
          'first_aid_steps': [
            {
              'step_number': 1,
              'title': 'Cari pertolongan',
              'instruction': 'Minta penilaian tenaga kesehatan.',
              'is_do_not': false,
            },
          ],
          'anti_myth_warnings': <String>[],
          'medical_disclaimer': 'Bukan diagnosis.',
        }),
        throwsFormatException,
      );
    },
  );

  test(
    'Radar rejects absent or invalid coordinates instead of mapping to zero',
    () {
      expect(() => HealthcareFacilityModel.fromJson({}), throwsFormatException);
      expect(() => RadarNearbyResultModel.fromJson({}), throwsFormatException);
    },
  );

  test(
    'Radar preserves unknown opening hours and emergency status as null',
    () {
      final facility = HealthcareFacilityModel.fromJson({
        'id': 'facility-1',
        'name': 'RS Contoh',
        'type': 'hospital',
        'is_24_hours': null,
        'has_emergency_room': null,
        'phone_number': null,
        'address': 'Jalan Contoh',
        'city': 'Jakarta',
        'latitude': -6.2,
        'longitude': 106.8,
        'distance_km': 1.2,
        'estimated_duration_mins': null,
        'google_maps_url': 'https://www.google.com/maps/dir/?api=1',
        'emergency_phone_url': null,
        'source': 'OpenStreetMap (data komunitas)',
      });
      expect(facility.is24Hours, isNull);
      expect(facility.hasEmergencyRoom, isNull);
      expect(facility.estimatedDurationMins, isNull);
    },
  );
}
