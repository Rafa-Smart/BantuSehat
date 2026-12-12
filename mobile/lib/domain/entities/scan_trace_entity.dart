/// Satu langkah analisis scan (transparansi), dari `analysis_trace` backend.
class ScanTraceStepEntity {
  const ScanTraceStepEntity({
    required this.index,
    required this.name,
    required this.status,
    required this.detail,
  });

  final int index;
  final String name;
  final String status; // ok | skipped | warning
  final String detail;
}
