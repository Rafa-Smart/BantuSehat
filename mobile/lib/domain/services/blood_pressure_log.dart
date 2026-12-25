import 'indicative_status.dart';

/// Home Blood Pressure Monitoring classification: PERHI/INA-SH, ESC/ESH 2021, ISH 2020.
/// Mirrors `web/src/domain/services/blood-pressure-log.ts`; keep both in sync.
enum BpBand { low, normal, elevated, hypertensionHome, crisis }

extension BpBandKey on BpBand {
  /// Value stored in `result.band` (identical to the web build).
  String get key => switch (this) {
    BpBand.hypertensionHome => 'hypertension_home',
    _ => name,
  };
}

class BpClassification {
  final BpBand band;
  final IndicativeStatus status;
  final String label;
  final String summary;

  const BpClassification({
    required this.band,
    required this.status,
    required this.label,
    required this.summary,
  });

  bool get isCrisis => band == BpBand.crisis;
}

class BpRange {
  static const int systolicMin = 50;
  static const int systolicMax = 300;
  static const int diastolicMin = 30;
  static const int diastolicMax = 200;
  static const int pulseMin = 30;
  static const int pulseMax = 220;
}

/// Returns an Indonesian error message, or null when the reading is valid.
String? validateBloodPressure(int? systolic, int? diastolic, int? pulse) {
  if (systolic == null ||
      diastolic == null ||
      systolic < BpRange.systolicMin ||
      systolic > BpRange.systolicMax ||
      diastolic < BpRange.diastolicMin ||
      diastolic > BpRange.diastolicMax) {
    return 'Masukkan sistolik (50–300) dan diastolik (30–200) yang valid.';
  }
  if (diastolic >= systolic) {
    return 'Diastolik harus lebih kecil dari sistolik.';
  }
  if (pulse != null && (pulse < BpRange.pulseMin || pulse > BpRange.pulseMax)) {
    return 'Nadi harus antara 30–220 bpm.';
  }
  return null;
}

BpClassification classifyBloodPressure(int systolic, int diastolic) {
  if (systolic >= 180 || diastolic >= 120) {
    return const BpClassification(
      band: BpBand.crisis,
      status: IndicativeStatus.consult,
      label: 'Sangat Tinggi, Darurat (≥180/120)',
      summary: 'Tekanan darah Anda sangat tinggi (krisis hipertensi). Ukur ulang 5 menit lagi dalam keadaan tenang. Bila ada nyeri dada, sesak napas, sakit kepala hebat, atau satu sisi tubuh terasa lemah, segera ke IGD.',
    );
  }
  if (systolic >= 135 || diastolic >= 85) {
    return const BpClassification(
      band: BpBand.hypertensionHome,
      status: IndicativeStatus.consult,
      label: 'Tekanan Darah Tinggi (≥135/85)',
      summary: 'Rata-rata tekanan darah Anda di rumah melewati batas normal (≥135/85 mmHg, setara ≥140/90 bila diukur di klinik). Ukur 2× sehari selama 7 hari, lalu bawa catatannya ke dokter.',
    );
  }
  if (systolic >= 125 || diastolic >= 80) {
    return const BpClassification(
      band: BpBand.elevated,
      status: IndicativeStatus.monitor,
      label: 'Sedikit Tinggi, Perlu Dipantau',
      summary: 'Tekanan darah Anda mendekati batas atas normal. Batasi garam (paling banyak 5 g atau 1 sendok teh sehari), rutin berolahraga, dan ukur secara berkala.',
    );
  }
  if (systolic < 90 || diastolic < 60) {
    return const BpClassification(
      band: BpBand.low,
      status: IndicativeStatus.monitor,
      label: 'Tekanan Darah Rendah (<90/60)',
      summary: 'Tekanan darah Anda di bawah 90/60 mmHg. Bila disertai pusing, lemas, pingsan, atau keringat dingin, duduk atau berbaring lalu segera periksa ke dokter. Bila tidak ada keluhan, ukur ulang dan terus pantau.',
    );
  }
  return const BpClassification(
    band: BpBand.normal,
    status: IndicativeStatus.normal,
    label: 'Normal untuk Pengukuran di Rumah',
    summary: 'Tekanan darah Anda masih di bawah batas tinggi untuk pengukuran di rumah (<135/85 mmHg).',
  );
}

/// Ringkasan rata-rata riwayat; setara `summarizeBpSeries` di web.
/// Pembulatan meniru `Math.round` JavaScript (setengah dibulatkan ke atas).
class BpSeriesSummary {
  final int count;
  final int? avgSystolic;
  final int? avgDiastolic;
  final BpClassification? classification;

  const BpSeriesSummary({
    required this.count,
    this.avgSystolic,
    this.avgDiastolic,
    this.classification,
  });
}

int _jsRound(double value) => (value + 0.5).floor();

BpSeriesSummary summarizeBpSeries(
  List<({int systolic, int diastolic})> readings,
) {
  if (readings.isEmpty) return const BpSeriesSummary(count: 0);
  final sys = _jsRound(
    readings.fold<int>(0, (a, r) => a + r.systolic) / readings.length,
  );
  final dia = _jsRound(
    readings.fold<int>(0, (a, r) => a + r.diastolic) / readings.length,
  );
  return BpSeriesSummary(
    count: readings.length,
    avgSystolic: sys,
    avgDiastolic: dia,
    classification: classifyBloodPressure(sys, dia),
  );
}
