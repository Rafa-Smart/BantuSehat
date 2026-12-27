import '../../domain/entities/patient_scan_summary_entity.dart';

const _levels = {'tenang', 'perhatian', 'segera'};

/// Mengubah `patient_summary` dari backend; data tidak valid dibuang, tidak pernah dikarang.
PatientScanSummaryEntity? mapPatientScanSummary(Object? raw) {
  if (raw is! Map) return null;
  final headline = raw['headline'];
  final summary = raw['summary'];
  final level = raw['level'];
  if (headline is! String || headline.trim().isEmpty) return null;
  if (summary is! String || summary.trim().isEmpty) return null;
  if (level is! String || !_levels.contains(level)) return null;
  return PatientScanSummaryEntity(
    headline: headline,
    level: level,
    summary: summary,
    points: _points(raw['points']),
    actions: _strings(raw['actions']),
    warningSigns: _strings(raw['warning_signs']),
    fromAi: raw['source'] == 'ai',
  );
}

List<String> _strings(Object? raw) {
  if (raw is! List) return const [];
  return raw
      .whereType<String>()
      .where((s) => s.trim().isNotEmpty)
      .take(6)
      .toList(growable: false);
}

List<PatientScanPointEntity> _points(Object? raw) {
  if (raw is! List) return const [];
  final points = <PatientScanPointEntity>[];
  for (final item in raw.take(12)) {
    if (item is! Map) continue;
    final text = item['text'];
    if (text is! String || text.trim().isEmpty) continue;
    final title = item['title'];
    points.add(
      PatientScanPointEntity(title: title is String ? title : '', text: text),
    );
  }
  return points;
}
