import 'dart:math' as math;

// Koreksi kepekaan telinga per frekuensi untuk tes nada (setara hearing-calibration.ts di web).
// Nada rendah (250 Hz) dan tinggi (6000-8000 Hz) butuh bunyi lebih keras agar terdengar.
// Selisihnya mengikuti nilai acuan ISO 389-1 (earphone di telinga) terhadap 1000 Hz.
const hearingReferenceOffsetDb = <int, double>{
  250: 18.5,
  500: 4.5,
  1000: 0,
  2000: 2,
  4000: 2.5,
  6000: 8.5,
  8000: 6,
};

const _baseAmplitude = 0.25;
const _maxAmplitude = 0.9;
const _minAmplitude = 0.0005;

/// Amplitudo nada untuk tingkat relatif tertentu setelah koreksi kepekaan per frekuensi.
double hearingToneAmplitude(int frequencyHz, double relativeDb) {
  final offset = hearingReferenceOffsetDb[frequencyHz] ?? 0;
  final amplitude =
      _baseAmplitude * math.pow(10, (relativeDb + offset) / 20).toDouble();
  return amplitude.clamp(_minAmplitude, _maxAmplitude).toDouble();
}
