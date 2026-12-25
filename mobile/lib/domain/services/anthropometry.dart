import 'js_number_format.dart';
import 'indicative_status.dart';

/// Adult anthropometry: WHO WPRO Asia-Pacific BMI and Kemenkes waist circumference.
/// Mirrors `web/src/domain/services/anthropometry.ts`; keep both in sync.
enum BiologicalSex { male, female }

enum BmiCategory { underweight, normal, overweight, obese }

class AnthropometryRange {
  static const double weightMin = 20;
  static const double weightMax = 350;
  static const double heightMin = 100;
  static const double heightMax = 250;
  static const double waistMin = 30;
  static const double waistMax = 250;
}

class AnthropometryResult {
  final double bmi;
  final BmiCategory category;
  final String categoryLabel;
  final bool? centralObesity;
  final IndicativeStatus status;
  final String summary;

  const AnthropometryResult({
    required this.bmi,
    required this.category,
    required this.categoryLabel,
    required this.centralObesity,
    required this.status,
    required this.summary,
  });
}

/// Returns an Indonesian error message, or null when the inputs are valid for an adult.
String? validateAnthropometry({
  double? weightKg,
  double? heightCm,
  double? waistCm,
}) {
  if (weightKg == null ||
      weightKg < AnthropometryRange.weightMin ||
      weightKg > AnthropometryRange.weightMax) {
    return 'Berat badan dewasa harus 20–350 kg.';
  }
  if (heightCm == null ||
      heightCm < AnthropometryRange.heightMin ||
      heightCm > AnthropometryRange.heightMax) {
    return 'Tinggi badan dewasa harus 100–250 cm.';
  }
  if (waistCm != null &&
      (waistCm < AnthropometryRange.waistMin ||
          waistCm > AnthropometryRange.waistMax)) {
    return 'Lingkar perut harus 30–250 cm.';
  }
  return null;
}

AnthropometryResult evaluateAnthropometry({
  required double weightKg,
  required double heightCm,
  double? waistCm,
  BiologicalSex? sex,
}) {
  final heightM = heightCm / 100;
  final bmi = (weightKg / (heightM * heightM) * 10).round() / 10;

  var category = BmiCategory.normal;
  var categoryLabel = 'Normal (18,5–22,9)';
  if (bmi < 18.5) {
    category = BmiCategory.underweight;
    categoryLabel = 'Berat Badan Kurang (<18,5)';
  } else if (bmi >= 25.0) {
    category = BmiCategory.obese;
    categoryLabel = 'Obesitas, Standar Asia-Pasifik (≥25,0)';
  } else if (bmi >= 23.0) {
    category = BmiCategory.overweight;
    categoryLabel = 'Berat Badan Berlebih (23,0–24,9)';
  }

  bool? centralObesity;
  if (waistCm != null && sex != null) {
    centralObesity = waistCm >= (sex == BiologicalSex.male ? 90 : 80);
  }

  var status = IndicativeStatus.normal;
  if (category == BmiCategory.obese || centralObesity == true) {
    status = IndicativeStatus.consult;
  } else if (category == BmiCategory.overweight ||
      category == BmiCategory.underweight) {
    status = IndicativeStatus.monitor;
  }

  final waistNote = centralObesity == null
      ? ''
      : centralObesity
      ? ' Lingkar perut Anda melewati batas lemak perut berlebih (obesitas sentral) menurut Kemenkes: ≥90 cm untuk laki-laki, ≥80 cm untuk perempuan.'
      : ' Lingkar perut Anda masih di bawah batas lemak perut berlebih menurut Kemenkes.';

  return AnthropometryResult(
    bmi: bmi,
    category: category,
    categoryLabel: categoryLabel,
    centralObesity: centralObesity,
    status: status,
    summary:
        'Indeks berat badan (IMT) ${formatJsNumber(bmi)} kg/m² ($categoryLabel).$waistNote',
  );
}
