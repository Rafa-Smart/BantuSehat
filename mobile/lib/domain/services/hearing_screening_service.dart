// Pure-tone hearing screening helper (Phase 1: uncalibrated relative level check).
// Never claims dB HL or clinical audiometry diagnosis.

const hearingFrequenciesHz = <int>[250, 500, 1000, 2000, 4000, 6000, 8000];

const hearingRelativeLevels = <double>[0.06, 0.16, 0.30];

const tinnitusPitchPresetsHz = <int>[
  500, 1000, 2000, 3000, 4000, 6000, 8000, 10000,
];

class HearingEarResult {
  final List<int> heardHz;
  final Map<int, int> lowestLevelIndexByHz;

  const HearingEarResult({
    required this.heardHz,
    required this.lowestLevelIndexByHz,
  });
}

String summarizeHearingOutcome({
  required List<int> rightHeardHz,
  required List<int> leftHeardHz,
}) {
  final totalExpected = hearingFrequenciesHz.length * 2;
  final totalHeard = rightHeardHz.length + leftHeardHz.length;
  if (totalHeard == totalExpected) {
    return 'Semua nada uji (250–8000 Hz) pada kedua telinga terdengar pada level relatif aman. Ini bukan audiometri terkalibrasi.';
  }
  if (totalHeard >= totalExpected - 2) {
    return 'Sebagian besar nada terdengar ($totalHeard/$totalExpected frekuensi). Jika Anda merasa pendengaran menurun, periksakan ke fasilitas kesehatan.';
  }
  return 'Beberapa frekuensi tidak terdengar pada level relatif aman ($totalHeard/$totalExpected). Disarankan konsultasi THT/audiologi untuk pemeriksaan baku.';
}

int computeThiShortScore(List<int> itemScores) {
  return itemScores.fold<int>(0, (sum, v) => sum + v);
}
