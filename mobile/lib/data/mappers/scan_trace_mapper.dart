import '../../domain/entities/scan_trace_entity.dart';

const _maxSteps = 20;
const _maxDetailChars = 160;
const _statuses = {'ok', 'skipped', 'warning'};

/// Mengubah `analysis_trace` dari respons backend; baris yang tidak valid dilewati.
List<ScanTraceStepEntity> mapScanTrace(Object? raw) {
  if (raw is! List) return const [];
  final steps = <ScanTraceStepEntity>[];
  for (final item in raw.take(_maxSteps)) {
    if (item is! Map) continue;
    final name = item['name'];
    final status = item['status'];
    if (name is! String || status is! String || !_statuses.contains(status)) {
      continue;
    }
    final detail = item['detail'];
    final index = item['index'];
    steps.add(
      ScanTraceStepEntity(
        index: index is int ? index : steps.length + 1,
        name: name,
        status: status,
        detail: detail is String
            ? (detail.length > _maxDetailChars
                  ? detail.substring(0, _maxDetailChars)
                  : detail)
            : '',
      ),
    );
  }
  return List.unmodifiable(steps);
}
