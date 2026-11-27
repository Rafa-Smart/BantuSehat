import 'dart:math';

enum PpgSignalQuality {
  poor,
  fair,
  good;

  String get label {
    switch (this) {
      case PpgSignalQuality.poor:
        return 'Lemah';
      case PpgSignalQuality.fair:
        return 'Cukup';
      case PpgSignalQuality.good:
        return 'Baik';
    }
  }
}

enum HeartRateCategory {
  bradycardia,
  normal,
  tachycardia;

  static HeartRateCategory fromBpm(int bpm) {
    if (bpm < 60) return HeartRateCategory.bradycardia;
    if (bpm > 100) return HeartRateCategory.tachycardia;
    return HeartRateCategory.normal;
  }

  String get label {
    switch (this) {
      case HeartRateCategory.bradycardia:
        return 'Bradikardia (< 60 BPM)';
      case HeartRateCategory.normal:
        return 'Normal Istirahat (60–100 BPM)';
      case HeartRateCategory.tachycardia:
        return 'Takikardia (> 100 BPM)';
    }
  }

  bool get isExtremeWarning => this != HeartRateCategory.normal;
}

class HeartRateSample {
  final int timestampMs;
  final double redIntensity;

  const HeartRateSample({
    required this.timestampMs,
    required this.redIntensity,
  });
}

class HeartRateFrameStats {
  final double redAverage;
  final double greenAverage;
  final double blueAverage;
  final bool fingerDetected;

  const HeartRateFrameStats({
    required this.redAverage,
    required this.greenAverage,
    required this.blueAverage,
    required this.fingerDetected,
  });
}

class HeartRateResult {
  final String id;
  final int bpm;
  final PpgSignalQuality quality;
  final double confidenceScore;
  final HeartRateCategory category;
  final DateTime measuredAt;
  final List<double> waveformSamples;
  final bool isManualEntry;

  const HeartRateResult({
    this.id = '',
    required this.bpm,
    required this.quality,
    required this.confidenceScore,
    required this.category,
    required this.measuredAt,
    this.waveformSamples = const [],
    this.isManualEntry = false,
  });

  String get sourceType => isManualEntry ? 'manual' : 'camera_ppg';

  Map<String, dynamic> toMeasurementJson() => {
    'id': id.isEmpty ? _createMeasurementId() : id,
    'instrument_id': 'heart_rate_ppg',
    'source_type': sourceType,
    'measured_at': measuredAt.toUtc().toIso8601String(),
    'protocol_version': 'ppg-1',
    'algorithm_version': 'ppg-dart-1',
    'quality_status': isManualEntry ? 'manual' : quality.name,
    'result': {'bpm': bpm},
    'metadata': {
      'platform': 'android',
      if (!isManualEntry) 'quality_score': confidenceScore,
      if (!isManualEntry) 'sample_count': waveformSamples.length,
    },
  };

  factory HeartRateResult.fromMeasurementJson(Map<String, dynamic> json) {
    final result = json['result'] is Map<String, dynamic>
        ? json['result'] as Map<String, dynamic>
        : const <String, dynamic>{};
    final bpm = (result['bpm'] as num?)?.toInt() ?? 0;
    final source = json['source_type']?.toString() ?? 'camera_ppg';
    final qualityName = json['quality_status']?.toString() ?? 'poor';
    final metadata = json['metadata'] is Map<String, dynamic>
        ? json['metadata'] as Map<String, dynamic>
        : const <String, dynamic>{};
    return HeartRateResult(
      id: json['id']?.toString() ?? '',
      bpm: bpm,
      quality: PpgSignalQuality.values.firstWhere(
        (value) => value.name == qualityName,
        orElse: () => PpgSignalQuality.poor,
      ),
      confidenceScore: (metadata['quality_score'] as num?)?.toDouble() ?? 0,
      category: HeartRateCategory.fromBpm(bpm),
      measuredAt:
          DateTime.tryParse(json['measured_at']?.toString() ?? '')?.toLocal() ??
          DateTime.now(),
      isManualEntry: source == 'manual',
    );
  }

  static String _createMeasurementId() {
    final random = Random.secure();
    final bytes = List<int>.generate(16, (_) => random.nextInt(256));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    final hex = bytes
        .map((value) => value.toRadixString(16).padLeft(2, '0'))
        .join();
    return '${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20)}';
  }

  bool get isExtreme => bpm < 50 || bpm > 120;

  String buildChatSummary() {
    final source = isManualEntry
        ? 'pengukuran manual (oximeter/smartwatch)'
        : 'pemindaian kamera Contact PPG (kualitas sinyal ${quality.label}, kepercayaan ${(confidenceScore * 100).round()}%)';
    return 'Detak jantung saya tercatat $bpm BPM melalui $source. Ini adalah hasil skrining/perangkat konsumen, bukan diagnosis atau EKG.';
  }
}
