import '../../entities/health_measurement_entity.dart';
import '../blood_pressure_log.dart';
import '../glucose_log.dart';

/// Ringkasan hasil Deteksi Dini dalam bahasa sehari-hari untuk pasien.
class MeasurementPlainSummary {
  const MeasurementPlainSummary({
    required this.headline,
    required this.meaning,
    required this.nextStep,
  });

  /// Nilai utama, mis. "Tekanan darah 128/82 mmHg".
  final String headline;

  /// Arti hasil dalam bahasa mudah dipahami.
  final String meaning;

  /// Langkah yang disarankan untuk pasien.
  final String nextStep;
}

/// Mengubah satu catatan pengukuran menjadi kalimat yang bisa dipahami pasien.
/// Memakai pengklasifikasi yang sama dengan layar pencatatan agar konsisten.
MeasurementPlainSummary plainSummaryFor(HealthMeasurementEntity m) {
  final fallback = _generic(m);
  final server = m.interpretation;
  if (server != null) {
    return MeasurementPlainSummary(
      headline: server['result']!,
      meaning: (server['meaning'] ?? '').isEmpty ? fallback.meaning : server['meaning']!,
      nextStep: (server['next_step'] ?? '').isEmpty ? fallback.nextStep : server['next_step']!,
    );
  }
  return switch (m.instrumentId) {
    'blood_pressure_log' => _bloodPressure(m.result) ?? fallback,
    'glucose_log' => _glucose(m.result) ?? fallback,
    'anthropometry' => _anthropometry(m.result) ?? fallback,
    _ => fallback,
  };
}

MeasurementPlainSummary? _bloodPressure(Map<String, dynamic> result) {
  final systolic = _number(result['systolic_mmhg'])?.round();
  final diastolic = _number(result['diastolic_mmhg'])?.round();
  if (systolic == null || diastolic == null) return null;
  final c = classifyBloodPressure(systolic, diastolic);
  return MeasurementPlainSummary(
    headline: 'Tekanan darah $systolic/$diastolic mmHg',
    meaning: '${c.label}. ${c.summary}',
    nextStep: c.isCrisis
        ? 'Segera hubungi dokter atau layanan darurat, terutama jika ada sakit kepala hebat, nyeri dada, atau sesak.'
        : c.band == BpBand.normal || c.band == BpBand.low
        ? 'Lanjutkan pemantauan rutin dan jaga pola hidup sehat.'
        : 'Ukur ulang setelah beristirahat 5 menit, lalu bawa catatan ini ke dokter.',
  );
}

MeasurementPlainSummary? _glucose(Map<String, dynamic> result) {
  final contextKey = result['context'];
  final context = GlucoseContext.values
      .where((c) => c.key == contextKey)
      .firstOrNull;
  if (context == null) return null;
  final isHba1c = context == GlucoseContext.hba1c;
  final value = _number(isHba1c ? result['hba1c_pct'] : result['glucose_mg_dl'])
      ?.toDouble();
  if (value == null) return null;
  final c = classifyGlucose(context, value);
  return MeasurementPlainSummary(
    headline: isHba1c
        ? 'HbA1c ${_formatNumber(value)}%'
        : 'Gula darah ${value.round()} mg/dL (${context.label})',
    meaning: c.label,
    nextStep: switch (c.band) {
      GlucoseBand.normal =>
        'Pertahankan pola makan dan aktivitas fisik yang sudah baik.',
      GlucoseBand.hypoglycemia => 'Segera konsumsi gula cepat (misalnya minuman manis) dan hubungi dokter bila sering terjadi.',
      _ => 'Ulangi pemeriksaan sesuai anjuran dan bawa catatan ini ke dokter.',
    },
  );
}

MeasurementPlainSummary? _anthropometry(Map<String, dynamic> result) {
  final bmi = _number(result['bmi']);
  if (bmi == null) return null;
  final category = switch (result['category']) {
    'underweight' => (
      'Berat badan kurang',
      'Konsultasikan pola makan agar kebutuhan gizi tercukupi.',
    ),
    'normal' => (
      'Berat badan ideal',
      'Pertahankan pola makan dan aktivitas fisik Anda.',
    ),
    'overweight' => (
      'Berat badan berlebih',
      'Atur porsi makan dan tambah aktivitas fisik secara bertahap.',
    ),
    'obese' => (
      'Obesitas',
      'Konsultasikan rencana penurunan berat badan dengan dokter.',
    ),
    _ => (
      'Status tidak diketahui',
      'Bawa catatan ini ke dokter untuk dinilai.',
    ),
  };
  return MeasurementPlainSummary(
    headline: 'Indeks berat badan (IMT) ${_formatNumber(bmi)}',
    meaning: category.$1,
    nextStep: category.$2,
  );
}

MeasurementPlainSummary _generic(HealthMeasurementEntity m) =>
    MeasurementPlainSummary(
      headline: 'Hasil pengukuran mandiri',
      meaning: m.qualityStatus == 'indicative'
          ? 'Hasil ini perkiraan awal, bukan diagnosis. Dokter atau tenaga kesehatan akan menilainya bersama kondisi Anda.'
          : 'Hasil sudah tercatat. Dokter atau tenaga kesehatan akan menilainya bersama kondisi Anda.',
      nextStep: 'Bawa riwayat ini saat konsultasi dengan dokter.',
    );

double? _number(Object? value) => value is num ? value.toDouble() : null;

String _formatNumber(double value) => value == value.roundToDouble()
    ? value.round().toString()
    : value.toStringAsFixed(1);
