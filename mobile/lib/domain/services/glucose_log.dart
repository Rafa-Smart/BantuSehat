import 'indicative_status.dart';

/// Blood glucose log classification: PERKENI 2021 and ADA Standards of Care.
/// Mirrors `web/src/domain/services/glucose-log.ts`; keep both in sync.
enum GlucoseContext { fasting, random, postMeal2h, hba1c }

extension GlucoseContextKey on GlucoseContext {
  /// Value stored in `result.context` (identical to the web build).
  String get key => switch (this) {
    GlucoseContext.postMeal2h => 'post_meal_2h',
    _ => name,
  };

  String get label => switch (this) {
    // Sama dengan CTX_LABEL di glucose-log-screen.tsx (dipakai juga di ringkasan Chat AI).
    GlucoseContext.fasting => 'Gula Darah Puasa (GDP)',
    GlucoseContext.random => 'Gula Darah Sewaktu (GDS)',
    GlucoseContext.postMeal2h => '2 Jam Pascamakan',
    GlucoseContext.hba1c => 'HbA1c (%)',
  };
}

enum GlucoseBand { hypoglycemia, normal, prediabetes, diabetesRange }

class GlucoseClassification {
  final GlucoseBand band;
  final IndicativeStatus status;
  final String label;
  final String summary;

  const GlucoseClassification({
    required this.band,
    required this.status,
    required this.label,
    required this.summary,
  });

  bool get isHypoglycemia => band == GlucoseBand.hypoglycemia;
}

class GlucoseRange {
  static const double glucoseMin = 20;
  static const double glucoseMax = 800;
  static const double hba1cMin = 3.5;
  static const double hba1cMax = 20;
}

/// Returns an Indonesian error message, or null when the value is valid for [context].
String? validateGlucose(GlucoseContext context, double? value) {
  if (context == GlucoseContext.hba1c) {
    if (value == null ||
        value < GlucoseRange.hba1cMin ||
        value > GlucoseRange.hba1cMax) {
      return 'Masukkan HbA1c antara 3,5–20%.';
    }
    return null;
  }
  if (value == null ||
      value < GlucoseRange.glucoseMin ||
      value > GlucoseRange.glucoseMax) {
    return 'Masukkan kadar gula darah antara 20–800 mg/dL.';
  }
  return null;
}

GlucoseClassification classifyGlucose(GlucoseContext context, double value) {
  if (context == GlucoseContext.hba1c) return _classifyHba1c(value);
  if (value < 70) {
    return const GlucoseClassification(
      band: GlucoseBand.hypoglycemia,
      status: IndicativeStatus.consult,
      label: 'Hipoglikemia (<70 mg/dL)',
      summary: 'Gula darah rendah (<70 mg/dL). Bila sadar penuh, konsumsi 15 g karbohidrat cepat (mis. 1 sdm gula/teh manis) dan cek ulang 15 menit; bila lemas berat/kebingungan segera ke IGD.',
    );
  }
  if (context == GlucoseContext.fasting) return _classifyFasting(value);
  if (value >= 200) {
    return const GlucoseClassification(
      band: GlucoseBand.diabetesRange,
      status: IndicativeStatus.consult,
      label: 'Rentang Diabetes (≥200 mg/dL)',
      summary: 'Mencapai ambang ≥200 mg/dL (PERKENI 2021). Konsultasikan ke dokter untuk evaluasi lanjutan.',
    );
  }
  if (context == GlucoseContext.postMeal2h && value >= 140) {
    return const GlucoseClassification(
      band: GlucoseBand.prediabetes,
      status: IndicativeStatus.monitor,
      label: 'Toleransi Glukosa Terganggu (140–199 mg/dL)',
      summary: 'Berada di rentang prediabetes 2 jam pascamakan.',
    );
  }
  return const GlucoseClassification(
    band: GlucoseBand.normal,
    status: IndicativeStatus.normal,
    label: 'Dalam Rentang Normal',
    summary: 'Tidak melewati ambang prediabetes/diabetes pada konteks ini.',
  );
}

GlucoseClassification _classifyHba1c(double value) {
  if (value >= 6.5) {
    return const GlucoseClassification(
      band: GlucoseBand.diabetesRange,
      status: IndicativeStatus.consult,
      label: 'Rentang Diabetes (HbA1c ≥6,5%)',
      summary: 'Melewati ambang HbA1c ≥6,5% (PERKENI 2021 / ADA). Bawa hasil ke dokter untuk konfirmasi.',
    );
  }
  if (value >= 5.7) {
    return const GlucoseClassification(
      band: GlucoseBand.prediabetes,
      status: IndicativeStatus.monitor,
      label: 'Rentang Prediabetes (HbA1c 5,7–6,4%)',
      summary: 'Berada di rentang prediabetes. Perbaiki pola makan, aktivitas fisik, dan evaluasi berkala.',
    );
  }
  return const GlucoseClassification(
    band: GlucoseBand.normal,
    status: IndicativeStatus.normal,
    label: 'HbA1c Normal (<5,7%)',
    summary: 'Berada di rentang normal.',
  );
}

GlucoseClassification _classifyFasting(double value) {
  if (value >= 126) {
    return const GlucoseClassification(
      band: GlucoseBand.diabetesRange,
      status: IndicativeStatus.consult,
      label: 'Gula Darah Puasa Tinggi (≥126 mg/dL)',
      summary: 'Memenuhi ambang GDP ≥126 mg/dL (PERKENI 2021). Diperlukan pemeriksaan konfirmasi di faskes.',
    );
  }
  if (value >= 100) {
    return const GlucoseClassification(
      band: GlucoseBand.prediabetes,
      status: IndicativeStatus.monitor,
      label: 'GDP Terganggu / Prediabetes (100–125 mg/dL)',
      summary: 'Berada di rentang prediabetes. Cek ulang secara berkala dan jaga pola makan/olahraga.',
    );
  }
  return const GlucoseClassification(
    band: GlucoseBand.normal,
    status: IndicativeStatus.normal,
    label: 'Gula Darah Puasa Normal (<100 mg/dL)',
    summary: 'Berada di rentang normal puasa.',
  );
}
