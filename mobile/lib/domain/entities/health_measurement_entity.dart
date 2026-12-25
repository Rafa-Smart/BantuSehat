class HealthMeasurementEntity {
  final String id;
  final String instrumentId;
  final String sourceType;
  final DateTime measuredAt;
  final String qualityStatus;
  final String protocolVersion;
  final String algorithmVersion;
  final Map<String, dynamic> result;
  final Map<String, dynamic> metadata;

  /// Arti hasil berbahasa awam dari backend (sumber tunggal untuk web dan Android); null bila belum ada.
  final Map<String, String>? interpretation;

  const HealthMeasurementEntity({
    required this.id,
    required this.instrumentId,
    required this.sourceType,
    required this.measuredAt,
    required this.qualityStatus,
    this.protocolVersion = 'visual-acuity-0.1',
    this.algorithmVersion = 'tumbling-e-count-0.1',
    required this.result,
    this.metadata = const {},
    this.interpretation,
  });

  factory HealthMeasurementEntity.fromJson(Map<String, dynamic> json) {
    final rawResult = json['result'];
    final rawMetadata = json['metadata'];
    return HealthMeasurementEntity(
      id: json['id']?.toString() ?? '',
      instrumentId: json['instrument_id']?.toString() ?? '',
      sourceType: json['source_type']?.toString() ?? '',
      measuredAt:
          DateTime.tryParse(json['measured_at']?.toString() ?? '')?.toLocal() ??
          DateTime.now(),
      qualityStatus: json['quality_status']?.toString() ?? 'indicative',
      protocolVersion: json['protocol_version']?.toString() ?? 'unknown',
      algorithmVersion: json['algorithm_version']?.toString() ?? 'unknown',
      result: rawResult is Map<String, dynamic> ? rawResult : const {},
      metadata: rawMetadata is Map<String, dynamic> ? rawMetadata : const {},
      interpretation: _parseInterpretation(json['interpretation']),
    );
  }

  Map<String, dynamic> toCreateJson() => {
    'id': id,
    'instrument_id': instrumentId,
    'source_type': sourceType,
    'measured_at': measuredAt.toUtc().toIso8601String(),
    'protocol_version': protocolVersion,
    'algorithm_version': algorithmVersion,
    'quality_status': qualityStatus,
    'result': result,
    'metadata': metadata,
  };
}

Map<String, String>? _parseInterpretation(Object? raw) {
  if (raw is! Map) return null;
  final out = <String, String>{
    for (final e in raw.entries) e.key.toString(): e.value?.toString() ?? '',
  };
  return (out['result'] ?? '').isEmpty ? null : out;
}
