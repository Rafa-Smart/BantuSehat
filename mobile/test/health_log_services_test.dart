import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/anthropometry.dart';
import 'package:healty_mobile/domain/services/blood_pressure_log.dart';
import 'package:healty_mobile/domain/services/fetal_movement.dart';
import 'package:healty_mobile/domain/services/glucose_log.dart';
import 'package:healty_mobile/domain/services/indicative_status.dart';

void main() {
  group('classifyBloodPressure (matches web)', () {
    test('bands', () {
      expect(classifyBloodPressure(118, 76).band, BpBand.normal);
      expect(classifyBloodPressure(126, 78).band, BpBand.elevated);
      expect(classifyBloodPressure(120, 82).band, BpBand.elevated);
      expect(classifyBloodPressure(135, 80).band, BpBand.hypertensionHome);
      expect(classifyBloodPressure(128, 85).band, BpBand.hypertensionHome);
      expect(classifyBloodPressure(180, 100).band, BpBand.crisis);
      expect(classifyBloodPressure(150, 120).band, BpBand.crisis);
      expect(classifyBloodPressure(85, 55).band, BpBand.low);
    });

    test('stored band keys equal the web keys', () {
      expect(BpBand.hypertensionHome.key, 'hypertension_home');
      expect(BpBand.crisis.key, 'crisis');
    });

    test('validation mirrors the backend', () {
      expect(validateBloodPressure(120, 80, 70), isNull);
      expect(validateBloodPressure(280, 190, null), isNull);
      expect(validateBloodPressure(80, 90, null), isNotNull);
      expect(validateBloodPressure(310, 80, null), isNotNull);
      expect(validateBloodPressure(120, 80, 250), isNotNull);
      expect(validateBloodPressure(null, 80, null), isNotNull);
    });
  });

  group('classifyGlucose (matches web)', () {
    test('per-context thresholds', () {
      expect(classifyGlucose(GlucoseContext.fasting, 99).band, GlucoseBand.normal);
      expect(classifyGlucose(GlucoseContext.fasting, 100).band, GlucoseBand.prediabetes);
      expect(classifyGlucose(GlucoseContext.fasting, 126).band, GlucoseBand.diabetesRange);
      expect(classifyGlucose(GlucoseContext.postMeal2h, 139).band, GlucoseBand.normal);
      expect(classifyGlucose(GlucoseContext.postMeal2h, 140).band, GlucoseBand.prediabetes);
      expect(classifyGlucose(GlucoseContext.random, 150).band, GlucoseBand.normal);
      expect(classifyGlucose(GlucoseContext.random, 200).band, GlucoseBand.diabetesRange);
      expect(classifyGlucose(GlucoseContext.hba1c, 5.6).band, GlucoseBand.normal);
      expect(classifyGlucose(GlucoseContext.hba1c, 5.7).band, GlucoseBand.prediabetes);
      expect(classifyGlucose(GlucoseContext.hba1c, 6.5).band, GlucoseBand.diabetesRange);
    });

    test('hypoglycemia applies to glucose contexts only', () {
      expect(classifyGlucose(GlucoseContext.fasting, 65).isHypoglycemia, isTrue);
      expect(classifyGlucose(GlucoseContext.hba1c, 4.0).isHypoglycemia, isFalse);
    });

    test('context keys equal backend contexts', () {
      expect(GlucoseContext.postMeal2h.key, 'post_meal_2h');
      expect(GlucoseContext.hba1c.key, 'hba1c');
    });

    test('validation ranges', () {
      expect(validateGlucose(GlucoseContext.fasting, 95), isNull);
      expect(validateGlucose(GlucoseContext.fasting, 10), isNotNull);
      expect(validateGlucose(GlucoseContext.hba1c, 6.1), isNull);
      expect(validateGlucose(GlucoseContext.hba1c, 25), isNotNull);
      expect(validateGlucose(GlucoseContext.random, null), isNotNull);
    });
  });

  group('evaluateAnthropometry (matches web)', () {
    test('Asia-Pacific BMI categories', () {
      expect(evaluateAnthropometry(weightKg: 50, heightCm: 170).category, BmiCategory.underweight);
      expect(evaluateAnthropometry(weightKg: 65, heightCm: 170).category, BmiCategory.normal);
      expect(evaluateAnthropometry(weightKg: 68, heightCm: 170).category, BmiCategory.overweight);
      expect(evaluateAnthropometry(weightKg: 75, heightCm: 170).category, BmiCategory.obese);
    });

    test('sex-specific waist threshold', () {
      final male = evaluateAnthropometry(weightKg: 65, heightCm: 170, waistCm: 88, sex: BiologicalSex.male);
      final female = evaluateAnthropometry(weightKg: 65, heightCm: 170, waistCm: 88, sex: BiologicalSex.female);
      expect(male.centralObesity, isFalse);
      expect(female.centralObesity, isTrue);
      expect(female.status, IndicativeStatus.consult);
      expect(evaluateAnthropometry(weightKg: 65, heightCm: 170).centralObesity, isNull);
    });

    test('rejects child-sized inputs that adult thresholds cannot judge', () {
      expect(validateAnthropometry(weightKg: 12, heightCm: 90), isNotNull);
      expect(validateAnthropometry(weightKg: 65, heightCm: 170), isNull);
    });
  });

  group('evaluateFetalSession (matches web)', () {
    test('reached inside the window', () {
      final r = evaluateFetalSession(kickCount: 10, elapsedSeconds: 1800, stoppedByUser: false);
      expect(r.status, FetalSessionStatus.reached);
      expect(r.severity, IndicativeStatus.normal);
    });

    test('in progress below target before 2 hours', () {
      final r = evaluateFetalSession(kickCount: 4, elapsedSeconds: 900, stoppedByUser: false);
      expect(r.finished, isFalse);
    });

    test('consult when fewer than 10 after 2 hours', () {
      final r = evaluateFetalSession(kickCount: 6, elapsedSeconds: fetalWindowSeconds, stoppedByUser: false);
      expect(r.status, FetalSessionStatus.windowElapsed);
      expect(r.severity, IndicativeStatus.consult);
    });

    test('early stop is never reassuring', () {
      final r = evaluateFetalSession(kickCount: 3, elapsedSeconds: 600, stoppedByUser: true);
      expect(r.status, FetalSessionStatus.stoppedEarly);
      expect(r.severity, IndicativeStatus.monitor);
      expect(r.interpretation, contains('belum bisa disimpulkan'));
    });

    test('status keys equal the backend values', () {
      expect(FetalSessionStatus.windowElapsed.key, 'window_elapsed');
      expect(FetalSessionStatus.stoppedEarly.key, 'stopped_early');
    });

    test('formatClock', () {
      expect(formatClock(65), '01:05');
      expect(formatClock(3725), '1:02:05');
      expect(formatClock(-3), '00:00');
    });
  });
}
