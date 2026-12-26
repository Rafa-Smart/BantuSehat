import '../../domain/services/body_vitals_log.dart';

class SimpleLogField {
  final String label;
  final String unit;
  final double min;
  final double max;
  final String example;
  const SimpleLogField(this.label, this.unit, this.min, this.max, this.example);
}

/// Konfigurasi catatan satu angka (setara `simple-log-configs.ts` web).
class SimpleLogConfig {
  final String instrument;
  final String title;
  final String description;
  final String protocol;
  final String resultKey;
  final SimpleLogField field;
  final SimpleLogField? extra;
  final VitalClassification Function(double) classify;
  final Map<String, num> Function(double, double?) buildResult;
  final String Function(Map<String, dynamic>) primaryText;

  const SimpleLogConfig({
    required this.instrument,
    required this.title,
    required this.description,
    required this.protocol,
    required this.resultKey,
    required this.field,
    this.extra,
    required this.classify,
    required this.buildResult,
    required this.primaryText,
  });
}

final temperatureLog = SimpleLogConfig(
  instrument: 'body_temperature',
  title: 'Catatan Suhu Tubuh',
  description: 'Catat suhu dari termometer. Tulis angka apa adanya, boleh pakai koma, misalnya 36,8.',
  protocol: 'oral-axilla-1',
  resultKey: 'temperature_c',
  field: const SimpleLogField('Suhu tubuh', '°C', 30, 45, '36,8'),
  classify: classifyTemperature,
  buildResult: (v, _) => {'temperature_c': v},
  primaryText: (r) => '${r['temperature_c'] ?? '-'} °C',
);

final spo2Log = SimpleLogConfig(
  instrument: 'spo2_log',
  title: 'Catatan Saturasi Oksigen',
  description:
      'Catat kadar oksigen dari oksimeter jari setelah duduk tenang 5 menit.',
  protocol: 'fingertip-oximeter-1',
  resultKey: 'spo2_pct',
  field: const SimpleLogField('Saturasi oksigen', '%', 50, 100, '97'),
  extra: const SimpleLogField('Nadi', 'kali/menit', 30, 220, '78'),
  classify: classifySpo2,
  buildResult: (v, pulse) => {
    'spo2_pct': v,
    if (pulse != null) 'pulse_bpm': pulse.round(),
  },
  primaryText: (r) => 'SpO₂ ${r['spo2_pct'] ?? '-'}%',
);

final sleepLog = SimpleLogConfig(
  instrument: 'sleep_log',
  title: 'Catatan Tidur',
  description:
      'Catat berapa jam Anda tidur semalam. Boleh pakai koma, misalnya 6,5.',
  protocol: 'self-report-1',
  resultKey: 'sleep_hours',
  field: const SimpleLogField('Lama tidur', 'jam', 0.5, 24, '7,5'),
  extra: const SimpleLogField(
    'Kualitas tidur 1 (buruk) sampai 5 (nyenyak)',
    '1–5',
    1,
    5,
    '4',
  ),
  classify: classifySleep,
  buildResult: (v, q) => {
    'sleep_hours': v,
    if (q != null) 'quality': q.round(),
  },
  primaryText: (r) => '${r['sleep_hours'] ?? '-'} jam',
);
