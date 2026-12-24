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
    GlucoseContext.postMeal2h => '2 Jam Setelah Makan',
    GlucoseContext.hba1c => 'Rata-rata Gula 3 Bulan (HbA1c %)',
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
      label: 'Gula Darah Terlalu Rendah (<70 mg/dL)',
      summary: 'Gula darah Anda terlalu rendah (hipoglikemia, <70 mg/dL). Bila masih sadar penuh, segera makan atau minum 15 g gula (mis. 1 sdm gula atau teh manis), lalu cek ulang 15 menit kemudian. Bila sangat lemas atau bingung, segera ke IGD.',
    );
  }
  if (context == GlucoseContext.fasting) return _classifyFasting(value);
  if (value >= 200) {
    return const GlucoseClassification(
      band: GlucoseBand.diabetesRange,
      status: IndicativeStatus.consult,
      label: 'Masuk Kisaran Diabetes (≥200 mg/dL)',
      summary: 'Gula darah Anda ≥200 mg/dL, masuk kisaran diabetes menurut PERKENI 2021. Konsultasikan ke dokter untuk pemeriksaan lebih lanjut.',
    );
  }
  if (context == GlucoseContext.postMeal2h && value >= 140) {
    return const GlucoseClassification(
      band: GlucoseBand.prediabetes,
      status: IndicativeStatus.monitor,
      label: 'Gula Darah Setelah Makan di Atas Normal (140–199 mg/dL)',
      summary: 'Gula darah 2 jam setelah makan di atas normal, tetapi belum masuk diabetes (prediabetes).',
    );
  }
  return const GlucoseClassification(
    band: GlucoseBand.normal,
    status: IndicativeStatus.normal,
    label: 'Normal',
    summary: 'Gula darah Anda dalam batas normal untuk jenis pemeriksaan ini.',
  );
}

GlucoseClassification _classifyHba1c(double value) {
  if (value >= 6.5) {
    return const GlucoseClassification(
      band: GlucoseBand.diabetesRange,
      status: IndicativeStatus.consult,
      label: 'Masuk Kisaran Diabetes (HbA1c ≥6,5%)',
      summary: 'Rata-rata gula darah 3 bulan Anda (HbA1c) ≥6,5%, masuk kisaran diabetes menurut PERKENI 2021 / ADA. Bawa hasil ini ke dokter untuk dipastikan.',
    );
  }
  if (value >= 5.7) {
    return const GlucoseClassification(
      band: GlucoseBand.prediabetes,
      status: IndicativeStatus.monitor,
      label: 'Kisaran Prediabetes (HbA1c 5,7–6,4%)',
      summary: 'Gula darah Anda di atas normal, tetapi belum masuk diabetes (prediabetes). Perbaiki pola makan, tambah aktivitas fisik, dan periksa ulang secara berkala.',
    );
  }
  return const GlucoseClassification(
    band: GlucoseBand.normal,
    status: IndicativeStatus.normal,
    label: 'HbA1c Normal (<5,7%)',
    summary: 'Hasil Anda dalam batas normal.',
  );
}

GlucoseClassification _classifyFasting(double value) {
  if (value >= 126) {
    return const GlucoseClassification(
      band: GlucoseBand.diabetesRange,
      status: IndicativeStatus.consult,
      label: 'Gula Darah Puasa Tinggi (≥126 mg/dL)',
      summary: 'Gula darah puasa Anda ≥126 mg/dL, sudah melewati batas menurut PERKENI 2021. Perlu pemeriksaan ulang di puskesmas atau klinik untuk memastikan.',
    );
  }
  if (value >= 100) {
    return const GlucoseClassification(
      band: GlucoseBand.prediabetes,
      status: IndicativeStatus.monitor,
      label: 'Gula Darah Puasa di Atas Normal (100–125 mg/dL)',
      summary: 'Gula darah Anda di atas normal, tetapi belum masuk diabetes (prediabetes). Cek ulang secara berkala serta jaga pola makan dan olahraga.',
    );
  }
  return const GlucoseClassification(
    band: GlucoseBand.normal,
    status: IndicativeStatus.normal,
    label: 'Gula Darah Puasa Normal (<100 mg/dL)',
    summary: 'Gula darah puasa Anda dalam batas normal.',
  );
}
